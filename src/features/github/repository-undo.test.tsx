import { fireEvent, screen, waitFor } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  account,
  github,
  renderGithub,
  repository,
} from "@/test/github-fixtures"
import { failing, type Answers } from "@/test/library-fixtures"
import unstarExample from "@/test/platform-examples/github/repository-actions/unstar-answer.json"
import untrackExample from "@/test/platform-examples/github/repository-actions/untrack-answer.json"
import heldExample from "@/test/platform-examples/github/repository-actions/untrack-still-held-answer.json"

const ACTION = "POST /v1/gh/repositories/actions"
const NOTHING_ELSE = { starred: false, lists: [] }

/** The page of a repository that the user tracks until the action. */
function open(changes: object, answers: Answers = {}) {
  let tracked = true
  return renderGithub(`/github/${repository.id}`, {
    [github.repository]: () => ({ ...repository, ...changes, tracked }),
    [ACTION]: () => {
      tracked = false
      return untrackExample
    },
    ...answers,
  })
}
const press = async (name: string) =>
  fireEvent.click(await screen.findByRole("button", { name }))

describe("the end of tracking", () => {
  it("sends neither an account nor a confirmation, and asks GitHub nothing", async () => {
    const calls = open(NOTHING_ELSE)
    await press("Stop tracking…")
    expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      "Stop tracking acme/widget-1?"
    )
    await press("Stop tracking it")

    expect(
      await screen.findByText("You do not track it any more.")
    ).toBeInTheDocument()
    expect(
      screen.getByText(/no longer asked to back it up for you/i)
    ).toBeInTheDocument()
    expect(
      await screen.findByRole("button", { name: "Track…" })
    ).toBeInTheDocument()
    const posts = calls.filter(({ method }) => method === "POST")
    expect(posts.map(({ body }) => body)).toEqual([
      {
        mode: "untrack",
        target: {
          canonical_url: "https://github.com/acme/widget-1",
          github_repository_numeric_id: repository.github_repository_numeric_id,
          repository_full_name: "acme/widget-1",
        },
        idempotency_key: expect.any(String),
      },
    ])
  })

  it.each([
    [NOTHING_ELSE, /leaves your catalog.*no longer asks Vault .* for you/],
    [
      { starred: true, lists: [] },
      /you still star it, so Vault is still asked to back it up/i,
    ],
    [
      { starred: false, lists: [{ id: "1", name: "Reading" }] },
      /you still have it in the star list Reading, so/i,
    ],
    [
      { starred: true, lists: [{ id: "1", name: "Reading" }] },
      /you still star it and have it in the star list Reading, so/i,
    ],
  ])("says before what stays: %j", async (changes, text) => {
    open(changes)
    await press("Stop tracking…")
    const question = await screen.findByRole("alertdialog")
    expect(question).toHaveTextContent(text)
    expect(question).toHaveTextContent(/Vault deletes nothing/)
  })

  it("says afterwards that the backup goes on", async () => {
    open({ starred: true }, { [ACTION]: () => heldExample })
    await press("Stop tracking…")
    await press("Stop tracking it")
    expect(
      await screen.findByText(/still asked to back it up, because you/i)
    ).toBeInTheDocument()
  })
})

describe("the end of a star", () => {
  const starred = { starred: true, tracked: false, lists: [] }
  const UUID = /[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/
  const openStarred = (changes: object = {}, answers: Answers = {}) =>
    open(starred, {
      [github.repository]: () => ({ ...repository, ...starred, ...changes }),
      [ACTION]: () => unstarExample,
      ...answers,
    })

  it("names the account and the confirmation, and asks for no preview", async () => {
    const calls = openStarred({ tracked: true })
    await press("Remove the star…")
    const question = await screen.findByRole("alertdialog")
    expect(question).toHaveTextContent(
      "Remove your star from acme/widget-1 at GitHub?"
    )
    expect(question).toHaveTextContent(/changes your GitHub account/)
    expect(question).toHaveTextContent(/You still track it, so Vault is still/)
    await press("Remove the star")
    expect(
      await screen.findByText("The star at GitHub is gone.")
    ).toBeInTheDocument()
    const posts = calls.filter(({ method }) => method === "POST")
    expect(posts.map(({ body }) => body)).toEqual([
      {
        mode: "unstar",
        target: {
          canonical_url: "https://github.com/acme/widget-1",
          github_repository_numeric_id: repository.github_repository_numeric_id,
          repository_full_name: "acme/widget-1",
        },
        account_ref: account.account_ref,
        idempotency_key: expect.stringMatching(UUID),
        confirmation_evidence_ref: expect.stringMatching(/^web-confirmation:/),
      },
    ])
  })

  it.each([
    [() => ({ ...account, account_ref: null }), /account is not connected/i],
    [failing({ kind: "not-found", status: 404 }), /account is not connected/i],
    [failing({ kind: "terminal", status: 503 }), /does not answer now/i],
  ])("asks nothing without an account: %#", async (answer, text) => {
    const calls = openStarred({}, { [github.account]: answer })
    await press("Remove the star…")
    expect(await screen.findByRole("alert")).toHaveTextContent(text)
    expect(screen.queryByRole("alertdialog")).toBeNull()
    expect(calls.some(({ method }) => method === "POST")).toBe(false)
  })

  it("keeps the outcome when the repository left the catalog", async () => {
    let isGone = false
    openStarred(
      {},
      {
        [github.repository]: () => {
          if (isGone) throw { kind: "not-found", status: 404 }
          return { ...repository, ...starred }
        },
        [ACTION]: () => {
          isGone = true
          return unstarExample
        },
      }
    )
    await press("Remove the star…")
    await press("Remove the star")
    expect(
      await screen.findByText(/your catalog has no repository/i)
    ).toBeInTheDocument()
    expect(screen.getByText("The star at GitHub is gone.")).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /star|track/i })).toBeNull()
    )
    expect(screen.queryByText("In your catalog")).toBeNull()
  })
})
