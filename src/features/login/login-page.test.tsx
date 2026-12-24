import { fireEvent, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { SignInOutcome } from "@/auth/provider"
import type { ApiError } from "@/api/gateway/errors"
import { gatewayOf, renderApp } from "@/test/app-harness"

const refused: ApiError = { kind: "unauthenticated", status: 401 }

/** The sign-in page of a client whose provider answers as the test says. */
async function renderSignIn(signIn: (code: string) => Promise<SignInOutcome>) {
  const spy = vi.fn(signIn)
  renderApp({
    gateway: gatewayOf(() => Promise.reject(refused)),
    provider: { signIn: spy },
    routeModules: {
      search: () => Promise.resolve({ default: () => <h1>Search</h1> }),
    },
  })
  await screen.findByRole("heading", { name: /sign in to ratatoskr/i })
  return spy
}

const field = () => screen.getByRole("textbox", { name: "Sign-in code" })
const submit = (code: string) => {
  fireEvent.change(field(), { target: { value: code } })
  const button = screen.getByRole("button", { name: /^sign in$/i })
  // A click of a pointer takes the focus from the field.
  button.focus()
  fireEvent.click(button)
}

describe("the sign-in page", () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.replaceState(null, "", "/")
  })

  it("says where the code comes from and offers a field for one-time codes", async () => {
    await renderSignIn(async () => ({ status: "refused" }))

    expect(field()).toHaveAttribute("autocomplete", "one-time-code")
    expect(field()).toHaveAttribute("autocapitalize", "characters")
    expect(field()).toHaveAttribute("spellcheck", "false")
    // A limit would cut a code that is pasted with spaces around it.
    expect(field()).not.toHaveAttribute("maxlength")
    expect(field()).toHaveAccessibleDescription(/\/login.*bot.*five minutes/i)
    expect(document.querySelector("input[type=password]")).toBeNull()
  })

  it("signs in and opens the client", async () => {
    await renderSignIn(async () => ({ status: "signed-in" }))

    submit("ABCD-EFGH-JKMN")

    expect(
      await screen.findByRole("heading", { name: "Search" })
    ).toBeInTheDocument()
  })

  it.each([
    "ABCD-EFGH-JKMN",
    "abcdefghjkmn",
    " abcd efgh jkmn\n",
    "OIL0-1111-2222",
  ])("hands the form %j to the server", async (code) => {
    const signIn = await renderSignIn(async () => ({ status: "refused" }))

    submit(code)

    await screen.findByRole("alert")
    expect(signIn).toHaveBeenCalledTimes(1)
    expect(signIn.mock.calls[0][0].replace(/[\s-]/g, "")).toBe(
      code.replace(/[\s-]/g, "")
    )
  })

  it("does not spend an attempt of the server on an incomplete code", async () => {
    const signIn = await renderSignIn(async () => ({ status: "refused" }))

    submit("ABCD-EFGH")

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /12 letters and digits/i
    )
    expect(signIn).not.toHaveBeenCalled()
    expect(field()).toHaveFocus()
  })

  it.each<[SignInOutcome, RegExp]>([
    [{ status: "refused" }, /not accepted.*send \/login again/i],
    [{ status: "not-configured" }, /not set up/i],
    [{ status: "wrong-origin" }, /does not accept .* from this address/i],
    [{ status: "cookie-refused" }, /did not keep the session cookie/i],
    [{ status: "unreachable" }, /could not be reached/i],
    [{ status: "failed" }, /could not finish the sign-in/i],
    [{ status: "rate-limited" }, /too many .* try again in a minute/i],
    [
      { status: "rate-limited", retryAfterSeconds: 20 },
      /try again in 20 seconds/i,
    ],
    [
      { status: "rate-limited", retryAfterSeconds: 61 },
      /try again in 2 minutes/i,
    ],
  ])("announces its own message for %o", async (outcome, message) => {
    await renderSignIn(async () => outcome)

    submit("ABCD-EFGH-JKMN")

    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent(message)
    expect(field()).toHaveAccessibleDescription(message)
    expect(field()).toHaveFocus()
    expect(field()).toHaveValue("ABCD-EFGH-JKMN")
  })

  it("marks the field invalid only when the code is the problem", async () => {
    let outcome: SignInOutcome = { status: "refused" }
    await renderSignIn(async () => outcome)

    submit("ABCD-EFGH-JKMN")
    await screen.findByRole("alert")
    expect(field()).toBeInvalid()

    outcome = { status: "unreachable" }
    submit("ABCD-EFGH-JKMN")
    await screen.findByText(/could not be reached/i)
    expect(field()).toBeValid()
  })

  it("shows that it is working and sends one attempt for two submits", async () => {
    let finish!: (outcome: SignInOutcome) => void
    const signIn = await renderSignIn(
      () =>
        new Promise((resolve) => {
          finish = resolve
        })
    )

    submit("ABCD-EFGH-JKMN")
    const pending = await screen.findByRole("button", { name: /signing in/i })
    expect(pending).toBeDisabled()
    fireEvent.submit(field().closest("form")!)
    expect(signIn).toHaveBeenCalledTimes(1)

    finish({ status: "refused" })
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /^sign in$/i })).toBeEnabled()
    )
  })
})
