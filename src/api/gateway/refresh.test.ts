import { describe, expect, it, vi } from "vitest"
import { sessionOf } from "./gateway-fixtures"
import { createRefreshCoordinator, type RefreshResult } from "./refresh"

/** A refresh whose completion the test controls. */
function deferredRefresh() {
  let release: ((result: RefreshResult) => void) | null = null
  const refresh = vi.fn(
    () =>
      new Promise<RefreshResult>((resolve) => {
        release = resolve
      })
  )
  return {
    refresh,
    completeWith: (result: RefreshResult) => release?.(result),
  }
}

describe("single-flight refresh coordination", () => {
  it("runs one refresh for concurrent callers", async () => {
    const gate = deferredRefresh()
    const coordinator = createRefreshCoordinator(sessionOf(gate))

    const waiters = Array.from({ length: 10 }, () => coordinator.refreshOnce())
    gate.completeWith({ status: "refreshed" })
    const renewals = await Promise.all(waiters)

    expect(gate.refresh).toHaveBeenCalledTimes(1)
    expect(renewals.every((renewal) => renewal.renewed)).toBe(true)
  })

  it("starts a new refresh once the previous one has settled", async () => {
    const gate = deferredRefresh()
    const coordinator = createRefreshCoordinator(sessionOf(gate))

    const first = coordinator.refreshOnce()
    gate.completeWith({ status: "refused" })
    expect((await first).renewed).toBe(false)

    const second = coordinator.refreshOnce()
    gate.completeWith({ status: "refreshed" })
    expect((await second).renewed).toBe(true)
    expect(gate.refresh).toHaveBeenCalledTimes(2)
  })

  it("reports the end of the session once for all waiters, and only when one confirms it", async () => {
    const session = sessionOf({ refresh: async () => ({ status: "refused" }) })
    const coordinator = createRefreshCoordinator(session)

    const renewals = await Promise.all([
      coordinator.refreshOnce(),
      coordinator.refreshOnce(),
    ])
    expect(session.onEnded).not.toHaveBeenCalled()

    for (const renewal of renewals) renewal.confirmEnd()
    expect(session.onEnded).toHaveBeenCalledTimes(1)
  })

  it("rejects every waiter with the reason when the refresh gave no verdict", async () => {
    const session = sessionOf({
      refresh: async () => ({ status: "failed", error: { kind: "offline" } }),
    })
    const coordinator = createRefreshCoordinator(session)

    const results = await Promise.allSettled([
      coordinator.refreshOnce(),
      coordinator.refreshOnce(),
    ])

    for (const result of results)
      expect(result).toEqual({
        status: "rejected",
        reason: { kind: "offline" },
      })
    expect(session.onEnded).not.toHaveBeenCalled()
  })
})
