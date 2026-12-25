import { fireEvent, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import type { ApiError } from "@/api/gateway/errors"
import { gatewayOf, renderApp } from "@/test/app-harness"
import { NOW, session } from "./provider-fixtures"
import { createSessionRecord } from "./session-record"

const offline: ApiError = { kind: "offline" }
const refused: ApiError = { kind: "unauthenticated", status: 401 }
const HOUR = 60 * 60 * 1000

const accepting = () =>
  Promise.resolve({ capabilities: ["library.search"], services: [] })
const signInHeading = () =>
  screen.findByRole("heading", { name: /sign in to ratatoskr/i })

/** Another tab writes, and the browser tells this one. */
function anotherTab(
  change: (record: ReturnType<typeof createSessionRecord>) => void
) {
  change(createSessionRecord())
  window.dispatchEvent(new StorageEvent("storage"))
}

describe("the application boot sequence", () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.replaceState(null, "", "/")
  })

  it("renders a designed pending state while the session question is open", () => {
    renderApp({ gateway: gatewayOf(() => new Promise(() => {})) })

    expect(screen.getByRole("status")).toHaveTextContent(
      /checking your session/i
    )
    expect(screen.queryByRole("banner")).not.toBeInTheDocument()
  })

  it("renders the protected shell when the server accepts the cookie", async () => {
    renderApp({ gateway: gatewayOf(accepting) })

    expect(await screen.findByRole("banner")).toBeInTheDocument()
    expect(screen.getByRole("navigation")).toBeInTheDocument()
    expect(screen.getByRole("main")).toBeInTheDocument()
  })

  it("renders the sign-in page without a notice when no session stands", async () => {
    renderApp({ gateway: gatewayOf(() => Promise.reject(refused)) })

    expect(await signInHeading()).toBeInTheDocument()
    expect(screen.queryByText(/your session ended/i)).not.toBeInTheDocument()
  })

  it("renders a boot failure with a working retry when Platform cannot be asked", async () => {
    const probe = vi.fn<() => Promise<unknown>>(() => Promise.reject(offline))
    renderApp({ gateway: gatewayOf(probe) })

    expect(
      await screen.findByText(/could not reach your deployment/i)
    ).toBeInTheDocument()
    expect(screen.queryByRole("banner")).not.toBeInTheDocument()

    probe.mockImplementation(accepting)
    fireEvent.click(screen.getByRole("button", { name: /^retry$/i }))

    expect(await screen.findByRole("banner")).toBeInTheDocument()
  })
})

describe("a session that changes while the application is open", () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.replaceState(null, "", "/collections")
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const routeModules = {
    collections: () => Promise.resolve({ default: () => <h1>Collections</h1> }),
  }

  it("leaves the page and opens the sign-in when another tab signs out", async () => {
    renderApp({ gateway: gatewayOf(accepting), routeModules })
    await screen.findByRole("heading", { name: "Collections" })

    anotherTab((record) => record.clear())

    expect(await signInHeading()).toBeInTheDocument()
    expect(screen.getByRole("status")).toHaveTextContent(/your session ended/i)
    expect(
      screen.queryByRole("heading", { name: "Collections" })
    ).not.toBeInTheDocument()
  })

  it("asks the server again when another tab signs in", async () => {
    let signedIn = false
    renderApp({
      gateway: gatewayOf(() =>
        signedIn ? accepting() : Promise.reject(refused)
      ),
      routeModules,
    })
    await signInHeading()

    signedIn = true
    anotherTab((record) =>
      record.write({
        sessionId: "another-session",
        userId: session.user_id,
        refreshedAt: NOW,
      })
    )

    expect(
      await screen.findByRole("heading", { name: "Collections" })
    ).toBeInTheDocument()
  })

  it("refreshes a session that was last refreshed more than a day ago, also in a tab that stays open", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] })
    let now = NOW
    const pass = (duration: number) => {
      now += duration
      vi.advanceTimersByTime(duration)
    }
    const calls: GatewayRequest[] = []
    renderApp({
      gateway: gatewayOf((request) => {
        calls.push(request)
        return request.path === "/v1/sessions/browser/refresh"
          ? Promise.resolve(session)
          : accepting()
      }),
      now: () => now,
      routeModules,
    })
    await screen.findByRole("heading", { name: "Collections" })
    const refreshes = () =>
      calls.filter((call) => call.path === "/v1/sessions/browser/refresh")
    expect(refreshes()).toHaveLength(0)

    // A tab in the background counts too, or its session would run out.
    const visibility = vi
      .spyOn(document, "visibilityState", "get")
      .mockReturnValue("hidden")
    pass(25 * HOUR)

    // `waitFor` of Testing Library polls with the interval that is fake here.
    await vi.waitFor(() => expect(refreshes()).toHaveLength(1))
    visibility.mockRestore()
    pass(2 * HOUR)
    await Promise.resolve()
    expect(refreshes()).toHaveLength(1)
  })

  it("refreshes an old session when the user comes back to the tab", async () => {
    const calls: string[] = []
    renderApp({
      gateway: gatewayOf((request) => {
        calls.push(request.path)
        return request.path === "/v1/sessions/browser/refresh"
          ? Promise.resolve(session)
          : accepting()
      }),
      routeModules,
    })
    await screen.findByRole("heading", { name: "Collections" })

    createSessionRecord().write({
      sessionId: session.session_id,
      userId: session.user_id,
      refreshedAt: NOW - 30 * HOUR,
    })
    document.dispatchEvent(new Event("visibilitychange"))

    await waitFor(() => expect(calls).toContain("/v1/sessions/browser/refresh"))
  })
})
