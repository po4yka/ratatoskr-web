import { fireEvent, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { SignOutOutcome } from "@/auth/provider"
import { gatewayOf, renderApp } from "@/test/app-harness"

async function openSignOut(signOut: () => Promise<SignOutOutcome>) {
  const spy = vi.fn(signOut)
  renderApp({
    gateway: gatewayOf(() =>
      Promise.resolve({ capabilities: ["library.search"], services: [] })
    ),
    provider: { signOut: spy },
    routeModules: {
      search: () => Promise.resolve({ default: () => <h1>Search</h1> }),
    },
  })
  await waitFor(() =>
    expect(screen.getByRole("heading", { name: "Search" })).toHaveFocus()
  )
  fireEvent.click(screen.getByRole("button", { name: /account/i }))
  fireEvent.click(await screen.findByRole("menuitem", { name: /sign out/i }))
  return { spy, dialog: await screen.findByRole("alertdialog") }
}

const confirm = () =>
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }))

describe("the sign-out flow", () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.replaceState(null, "", "/")
  })

  it("asks first and names the consequence", async () => {
    const { spy, dialog } = await openSignOut(async () => ({
      status: "signed-out",
    }))

    expect(dialog).toHaveTextContent(/ends this session at the server/i)
    expect(dialog).toHaveTextContent(/every tab of this browser/i)
    expect(spy).not.toHaveBeenCalled()
  })

  it("lands on the sign-in page once the server ended the session", async () => {
    const { spy } = await openSignOut(async () => ({ status: "signed-out" }))

    confirm()

    expect(
      await screen.findByRole("heading", { name: /sign in to ratatoskr/i })
    ).toBeInTheDocument()
    expect(screen.getByRole("status")).toHaveTextContent(/you are signed out/i)
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it.each([
    ["unreachable", /could not be reached.*may still be signed in/i],
    ["failed", /did not end the session.*may still be signed in/i],
  ] as const)(
    "claims no sign-out when the server did not confirm it: %s",
    async (status, message) => {
      const outcomes: SignOutOutcome[] = [{ status }, { status: "signed-out" }]
      const { spy } = await openSignOut(async () => outcomes.shift()!)

      confirm()

      expect(await screen.findByRole("alert")).toHaveTextContent(message)
      expect(screen.getByRole("alertdialog")).toBeInTheDocument()

      fireEvent.click(screen.getByRole("button", { name: "Try again" }))
      expect(
        await screen.findByRole("heading", { name: /sign in to ratatoskr/i })
      ).toBeInTheDocument()
      expect(spy).toHaveBeenCalledTimes(2)
    }
  )

  it("sends one sign-out while the first one runs", async () => {
    const { spy } = await openSignOut(() => new Promise(() => {}))

    confirm()

    const pending = await screen.findByRole("button", { name: /signing out/i })
    expect(pending).toBeDisabled()
    fireEvent.click(pending)
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: "Escape",
    })
    expect(screen.getByRole("alertdialog")).toBeInTheDocument()
    expect(spy).toHaveBeenCalledTimes(1)
  })
})
