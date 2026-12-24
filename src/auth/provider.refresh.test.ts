import { beforeEach, describe, expect, it, vi } from "vitest"
import type { ApiError } from "@/api/gateway/errors"
import {
  HOUR,
  NOW,
  answering,
  offline,
  session,
  setUp,
  unauthenticated,
} from "./provider-fixtures"

describe("the cookie of the browser session", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  describe("refresh", () => {
    it("replaces the cookie and lets the request outlive the page", async () => {
      const { provider, record, calls } = setUp(answering())
      record.write({ sessionId: session.session_id, refreshedAt: NOW - HOUR })
      const before = record.generation()

      await expect(provider.refresh()).resolves.toEqual({ status: "refreshed" })
      expect(calls[0]).toMatchObject({
        path: "/v1/sessions/browser/refresh",
        method: "POST",
        recover: false,
        keepalive: true,
      })
      expect(record.generation()).not.toBe(before)
    })

    it.each<[ApiError, object]>([
      [unauthenticated, { status: "refused" }],
      // Without a web origin Edge reads no cookie, so no session stands.
      [
        { kind: "not-found", status: 404, code: "platform.route.not_found" },
        { status: "refused" },
      ],
      [{ kind: "forbidden", status: 403 }, { status: "refused" }],
      [offline, { status: "failed", error: offline }],
      [
        { kind: "terminal", status: 429 },
        { status: "failed", error: { kind: "terminal", status: 429 } },
      ],
    ])(
      "gives a verdict only when the server did: %o",
      async (failure, result) => {
        const { provider, record } = setUp(answering(failure))
        record.write({ sessionId: session.session_id, refreshedAt: NOW })
        const before = record.generation()

        await expect(provider.refresh()).resolves.toEqual(result)
        expect(record.generation()).toBe(before)
      }
    )

    it("does not refresh again when another tab did while this one waited", async () => {
      const first = setUp(answering())
      const second = setUp(answering())

      const results = await Promise.all([
        first.provider.refresh(),
        second.provider.refresh(),
      ])

      expect(results).toEqual([
        { status: "refreshed" },
        { status: "refreshed" },
      ])
      expect(first.calls.length + second.calls.length).toBe(1)
    })

    it("is refused without a call when another tab signed out meanwhile", async () => {
      const here = setUp(answering())
      const there = setUp(answering())
      here.record.write({ sessionId: session.session_id, refreshedAt: NOW })

      const signedOut = there.provider.signOut()
      const refreshed = here.provider.refresh()

      await expect(signedOut).resolves.toEqual({ status: "signed-out" })
      await expect(refreshed).resolves.toEqual({ status: "refused" })
      expect(here.calls).toEqual([])
    })
  })

  describe("keeping the session fresh", () => {
    it("refreshes when a day has passed, once for all tabs", async () => {
      let now = NOW
      const first = setUp(answering(), () => now)
      const second = setUp(answering(), () => now)
      await first.provider.refresh()
      first.calls.length = 0

      await first.provider.keepFresh()
      expect(first.calls).toEqual([])

      now = NOW + 25 * HOUR
      await Promise.all([
        first.provider.keepFresh(),
        second.provider.keepFresh(),
      ])
      expect(
        [...first.calls, ...second.calls].map((call) => call.path)
      ).toEqual(["/v1/sessions/browser/refresh"])
    })

    it("stays quiet when the refresh fails, because the next one can succeed", async () => {
      const { provider, calls } = setUp(answering(offline))

      await expect(provider.keepFresh()).resolves.toBeUndefined()
      await provider.keepFresh()
      expect(calls).toHaveLength(2)
    })
  })
})

describe("session calls of several tabs", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("never runs two session calls at the same time", async () => {
    let running = 0
    let most = 0
    const { provider } = setUp(async (request) => {
      if (request.path === "/v1/capabilities") return {}
      running += 1
      most = Math.max(most, running)
      await new Promise((resolve) => setTimeout(resolve, 1))
      running -= 1
      return session
    })

    await Promise.all([
      provider.refresh(),
      provider.signOut(),
      provider.signIn("ABCD-EFGH-JKMN"),
    ])
    expect(most).toBe(1)
  })

  it("gives up a call that gets no answer, so that no tab waits forever", async () => {
    const { provider, calls } = setUp(answering())
    const timeout = vi.spyOn(AbortSignal, "timeout")

    await provider.refresh()

    expect(timeout).toHaveBeenCalledTimes(1)
    expect(calls[0].signal).toBe(timeout.mock.results[0].value)
  })

  it("reads a call that timed out as an unreachable server", async () => {
    const { provider } = setUp(() =>
      Promise.reject(new DOMException("too late", "TimeoutError"))
    )

    await expect(provider.signOut()).resolves.toEqual({ status: "unreachable" })
    await expect(provider.refresh()).resolves.toEqual({
      status: "failed",
      error: offline,
    })
  })
})
