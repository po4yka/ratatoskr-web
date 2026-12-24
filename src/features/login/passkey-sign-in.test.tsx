import { fireEvent, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  removeAuthenticator,
  stubAuthenticator,
} from "@/auth/authenticator-fixtures"
import type { PasskeySignInOutcome } from "@/auth/provider"
import { gatewayOf, renderApp } from "@/test/app-harness"

type SignIn = (signal: AbortSignal) => Promise<PasskeySignInOutcome>

async function renderSignIn(signInWithPasskey: SignIn) {
  const spy = vi.fn(signInWithPasskey)
  renderApp({
    gateway: gatewayOf(() =>
      Promise.reject({ kind: "unauthenticated", status: 401 })
    ),
    provider: {
      signInWithPasskey: spy,
      signIn: async () => ({ status: "signed-in" }),
    },
    routeModules: {
      search: () => Promise.resolve({ default: () => <h1>Search</h1> }),
    },
  })
  await screen.findByRole("heading", { name: /sign in to ratatoskr/i })
  return spy
}

const name = "Sign in with a passkey"
const button = () => screen.getByRole("button", { name })
const codeField = () => screen.getByRole("textbox", { name: "Sign-in code" })

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, "", "/")
})
afterEach(removeAuthenticator)

describe("the passkey on the sign-in page", () => {
  it("signs in and opens the client", async () => {
    stubAuthenticator({})
    await renderSignIn(async () => ({ status: "signed-in" }))

    fireEvent.click(button())

    expect(
      await screen.findByRole("heading", { name: "Search" })
    ).toBeInTheDocument()
  })

  it("is not offered by a browser without passkeys, and the code is", async () => {
    await renderSignIn(async () => ({ status: "failed" }))

    expect(screen.queryByRole("button", { name })).not.toBeInTheDocument()
    expect(codeField()).toBeInTheDocument()
  })

  it.each<[PasskeySignInOutcome, RegExp]>([
    [{ status: "cancelled" }, /no passkey was used/i],
    [{ status: "refused" }, /did not accept this passkey/i],
    [{ status: "rate-limited" }, /try again in a minute/i],
    [{ status: "unreachable" }, /could not be reached/i],
    [{ status: "wrong-origin" }, /address/i],
    [{ status: "cookie-refused" }, /did not keep the session cookie/i],
    [{ status: "failed" }, /could not finish/i],
  ])("explains %j and keeps the code", async (outcome, message) => {
    stubAuthenticator({})
    await renderSignIn(async () => outcome)

    fireEvent.click(button())

    expect(await screen.findByRole("alert")).toHaveTextContent(message)
    expect(button()).toBeEnabled()
    expect(codeField()).toBeInTheDocument()
  })

  it("goes away when the deployment has no passkeys, and leads to the code", async () => {
    stubAuthenticator({})
    await renderSignIn(async () => ({ status: "not-configured" }))

    fireEvent.click(button())

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /not set up in this deployment.*code/i
    )
    expect(screen.queryByRole("button", { name })).not.toBeInTheDocument()
    expect(codeField()).toHaveFocus()
  })

  it("asks once for two clicks and gives up when the code signs in", async () => {
    stubAuthenticator({})
    const signIn = await renderSignIn(() => new Promise(() => undefined))

    fireEvent.click(button())
    fireEvent.click(screen.getByRole("button", { name: /passkey/i }))
    expect(signIn).toHaveBeenCalledTimes(1)

    fireEvent.change(codeField(), { target: { value: "ABCD-EFGH-JKMN" } })
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }))
    await screen.findByRole("heading", { name: "Search" })

    await waitFor(() => expect(signIn.mock.calls[0][0].aborted).toBe(true))
  })
})
