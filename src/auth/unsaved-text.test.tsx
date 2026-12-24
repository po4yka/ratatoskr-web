import { act, fireEvent, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import { fileBytes } from "@/features/notes/browse-fixtures"
import { renderNotes } from "@/features/notes/notes-fixtures"
import { conflicts, writes } from "@/features/notes/write-fixtures"
import { publicationRoutes, renderSites } from "@/features/sites/sites-fixtures"
import { NOW, session } from "./provider-fixtures"
import { createSessionRecord } from "./session-record"

const NOTE = "/notes/connection-1?file=Projects%2FPlan.md"
const TEXT = "A long text that nobody saved."
const OTHER_USER = "018f0000-0000-7000-8000-000000000002"

/** The session routes: each sign-in opens a session of `user.id`. */
const user = { id: session.user_id }
let signIns = 0
function withSignIn(respond: (request: GatewayRequest) => unknown) {
  return (request: GatewayRequest) => {
    if (request.path !== "/v1/sessions/browser") return respond(request)
    signIns += 1
    return request.method === "DELETE"
      ? undefined
      : { ...session, session_id: `session-${signIns}`, user_id: user.id }
  }
}

/** What another tab does to the session, as the browser reports it here. */
function elsewhere(
  change: (record: ReturnType<typeof createSessionRecord>) => void
) {
  act(() => {
    change(createSessionRecord())
    window.dispatchEvent(new StorageEvent("storage"))
  })
}

async function signIn(id = session.user_id) {
  user.id = id
  fireEvent.change(await screen.findByLabelText("Sign-in code"), {
    target: { value: "ABCD-EFGH-JKMN" },
  })
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }))
}

function renderNote(): GatewayRequest[] {
  const calls: GatewayRequest[] = renderNotes({
    path: NOTE,
    respond: withSignIn((request) => writes(calls)(request)),
    stream: fileBytes,
  })
  return calls
}

const editor = () => screen.findByRole("textbox", { name: "Note text" })
async function writeText() {
  fireEvent.click(await screen.findByRole("button", { name: /edit this/i }))
  fireEvent.change(await editor(), { target: { value: TEXT } })
}
/** The note is there, and nothing of the text that was typed before. */
async function expectNoText() {
  await screen.findByRole("button", { name: "Edit this note" })
  expect(document.body).not.toHaveTextContent(TEXT)
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

describe("unsaved text when the session ends", () => {
  it("comes back after a sign-in of the same user, and nothing is sent", async () => {
    const calls = renderNote()
    await writeText()

    elsewhere((record) => record.end())
    await signIn()

    expect(await editor()).toHaveValue(TEXT)
    expect(
      screen.getByText(/session ended before this text was saved/i)
    ).toBeInTheDocument()
    expect(calls.some((call) => call.path.includes("/blobs"))).toBe(false)
    const kept = [localStorage, sessionStorage].map((s) =>
      JSON.stringify({ ...s })
    )
    expect(kept.join()).not.toContain(TEXT)
  })

  it("comes back when another tab opened a new session of the same user", async () => {
    renderNote()
    await writeText()

    elsewhere((record) =>
      record.write({
        sessionId: "session-of-another-tab",
        userId: session.user_id,
        refreshedAt: NOW,
      })
    )

    expect(await editor()).toHaveValue(TEXT)
  })

  it("never comes back for another user, nor for the first one after it", async () => {
    renderNote()
    await writeText()

    elsewhere((record) => record.end())
    await signIn(OTHER_USER)
    await expectNoText()

    elsewhere((record) => record.end())
    await signIn()
    await expectNoText()
  })

  it("is gone after a sign-out that the user asked for, here", async () => {
    renderNote()
    await writeText()

    fireEvent.click(screen.getByRole("button", { name: "Account" }))
    fireEvent.click(await screen.findByRole("menuitem", { name: /sign out/i }))
    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }))
    await signIn()

    await expectNoText()
  })

  it("is gone after a sign-out that the user asked for, in another tab", async () => {
    renderNote()
    await writeText()

    elsewhere((record) => record.clear())
    await signIn()

    await expectNoText()
  })

  it("does not come back after the user closed the editor", async () => {
    renderNote()
    await writeText()
    fireEvent.click(screen.getByRole("button", { name: "Close the editor" }))

    elsewhere((record) => record.end())
    await signIn()

    await expectNoText()
  })

  it("keeps the version that it started from, so that a save overwrites nothing", async () => {
    const calls = renderNote()
    await writeText()
    fireEvent.click(screen.getByRole("button", { name: "Save the note" }))
    const bases = () =>
      calls
        .filter((call) => call.path.endsWith("/writes"))
        .map(
          (call) =>
            (call.body as { operation: { update: { base_hash: string } } })
              .operation.update.base_hash
        )
    await waitFor(() => expect(bases()).toHaveLength(1))

    elsewhere((record) => record.end())
    await signIn()
    await editor()
    fireEvent.click(screen.getByRole("button", { name: "Save the note" }))

    await waitFor(() => expect(bases()).toHaveLength(2))
    expect(new Set(bases()).size).toBe(1)
  })
})

describe("the other editors when the session ends", () => {
  it("gives the content of a conflict resolution back", async () => {
    renderNotes({
      path: "/notes/conflicts/conflict-1",
      respond: withSignIn(conflicts),
    })
    const custom = { name: "Type the content yourself" }
    fireEvent.click(await screen.findByRole("radio", custom))
    fireEvent.change(screen.getByLabelText("Content to keep"), {
      target: { value: TEXT },
    })

    elsewhere((record) => record.end())
    await signIn()

    expect(await screen.findByLabelText("Content to keep")).toHaveValue(TEXT)
    expect(screen.getByRole("radio", custom)).toBeChecked()
  })

  it("gives the settings of a publication back", async () => {
    renderSites({ path: "/sites/blog", respond: withSignIn(publicationRoutes) })
    const folders = () => screen.findByLabelText("Included folders")
    fireEvent.change(await folders(), { target: { value: "essays" } })

    elsewhere((record) => record.end())
    await signIn()

    expect(await folders()).toHaveValue("essays")
  })

  it("does not call saved settings unsaved", async () => {
    renderSites({ path: "/sites/blog", respond: withSignIn(publicationRoutes) })
    const folders = () => screen.findByLabelText("Included folders")
    fireEvent.change(await folders(), { target: { value: "essays" } })
    fireEvent.click(
      screen.getByRole("button", { name: "Save the publication" })
    )
    await screen.findByText("The publication is saved.")

    elsewhere((record) => record.end())
    await signIn()

    await folders()
    expect(screen.queryByText(/session ended before/i)).not.toBeInTheDocument()
  })
})
