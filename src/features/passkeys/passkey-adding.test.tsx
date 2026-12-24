import { fireEvent, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import {
  credentialOf,
  domError,
  removeAuthenticator,
  stubAuthenticator,
} from "@/auth/authenticator-fixtures"
import {
  failing,
  options,
  renderPasskeys,
  routeOf,
  type Answers,
} from "./passkeys-fixtures"

const START = "POST /v1/passkeys/registrations"
const ADD = "POST /v1/passkeys"
const attestation = { id: "synthetic-passkey", type: "public-key" }

const nameField = () => screen.findByRole("textbox", { name: "Name" })

async function add(name: string) {
  fireEvent.change(await nameField(), { target: { value: name } })
  fireEvent.click(screen.getByRole("button", { name: "Add a passkey" }))
}

/** The page of a browser whose authenticator makes the passkey. */
function renderWithAuthenticator(answers: Answers = {}) {
  const { create } = stubAuthenticator({
    create: async () => credentialOf(attestation),
  })
  return { create, calls: renderPasskeys(answers) }
}

afterEach(removeAuthenticator)

describe("adding a passkey", () => {
  it("keeps a removal that happened while the authenticator waited", async () => {
    let finish: (credential: unknown) => void = () => undefined
    stubAuthenticator({ create: () => new Promise((done) => (finish = done)) })
    renderPasskeys()
    const remove = { name: "Remove Work laptop" }
    await screen.findByRole("button", remove)
    await add("Security key")

    fireEvent.click(screen.getByRole("button", remove))
    fireEvent.click(
      await screen.findByRole("button", { name: "Remove the passkey" })
    )
    await screen.findByText("Work laptop is removed.")
    finish(credentialOf(attestation))

    await screen.findByText("Security key is added.")
    expect(screen.queryByRole("button", remove)).not.toBeInTheDocument()
  })

  it("makes it with the options of the server and shows it", async () => {
    const { create, calls } = renderWithAuthenticator()

    await add("  Security key ")

    const outcome = await screen.findByText("Security key is added.")
    await waitFor(() => expect(outcome).toHaveFocus())
    expect(create.mock.calls[0][0].publicKey).toEqual({ creation: options })
    expect(calls.find((call) => routeOf(call) === ADD)?.body).toEqual({
      name: "Security key",
      credential: attestation,
    })
    expect(
      screen.getByRole("button", { name: "Remove Security key" })
    ).toBeInTheDocument()
    expect(await nameField()).toHaveValue("")
  })

  it.each(["   ", "x".repeat(121)])(
    "asks nobody for a passkey with the name %j",
    async (name) => {
      const { create, calls } = renderWithAuthenticator()

      await add(name)

      expect(await screen.findByRole("alert")).toHaveTextContent(
        /1 to 120 characters/i
      )
      expect(await nameField()).toHaveFocus()
      expect(await nameField()).toHaveAttribute("aria-invalid", "true")
      expect(create).not.toHaveBeenCalled()
      expect(calls.map(routeOf)).not.toContain(START)
    }
  )

  it("offers the sign-out when the sign-in is too long ago", async () => {
    renderWithAuthenticator({
      [START]: failing({
        kind: "forbidden",
        status: 403,
        code: "platform.auth.recent_sign_in_required",
      }),
    })

    await add("Security key")

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /sign in again.*ten minutes/i
    )
    fireEvent.click(screen.getByRole("button", { name: "Sign out…" }))
    expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      /sign out/i
    )
  })

  it.each<[string, object, RegExp]>([
    [
      START,
      { kind: "terminal", status: 409, code: "platform.passkey.limit_reached" },
      /ten passkeys/i,
    ],
    [START, { kind: "forbidden", status: 403 }, /this address/i],
    [START, { kind: "offline" }, /you are offline/i],
    [ADD, { kind: "invalid", status: 400 }, /did not accept.*remove it from/i],
    // Whether the server has it is open, so the text must not say either.
    [ADD, { kind: "offline" }, /not known whether.*refresh the list/i],
  ])("explains a failure of %s: %j", async (...[route, failure, message]) => {
    renderWithAuthenticator({ [route]: failing(failure) })

    await add("Security key")

    expect(await screen.findByRole("alert")).toHaveTextContent(message)
    expect(await nameField()).toHaveValue("Security key")
  })

  it.each([
    ["NotAllowedError", /no passkey was made/i],
    ["InvalidStateError", /already/i],
    ["SecurityError", /this address/i],
    ["ConstraintError", /cannot hold/i],
    ["UnknownError", /could not make/i],
  ])("explains the browser failure %s", async (name, message) => {
    stubAuthenticator({ create: () => Promise.reject(domError(name)) })
    const calls = renderPasskeys()

    await add("Security key")

    expect(await screen.findByRole("alert")).toHaveTextContent(message)
    expect(calls.map(routeOf)).not.toContain(ADD)
  })

  it("says so when the browser has no passkeys, and still lists them", async () => {
    renderPasskeys()

    expect(await screen.findByText("Work laptop")).toBeInTheDocument()
    expect(screen.getByText(/browser cannot add/i)).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Add a passkey" })
    ).not.toBeInTheDocument()
  })
})
