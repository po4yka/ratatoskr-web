import { beforeEach, describe, expect, it } from "vitest"
import type { ApiError } from "@/api/gateway/errors"
import {
  NOW,
  answering,
  offline,
  session,
  setUp,
  unauthenticated,
} from "./provider-fixtures"

describe("the browser session", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it.each([
    [undefined, "authenticated"],
    [unauthenticated, "unauthenticated"],
    [{ kind: "revoked" } as ApiError, "unauthenticated"],
    [offline, "unreachable"],
    [{ kind: "terminal", status: 504 } as ApiError, "unreachable"],
  ] as const)(
    "asks the server whether a session stands: %o",
    async (failure, status) => {
      const { provider, calls } = setUp(answering(failure))

      await expect(provider.probe()).resolves.toBe(status)
      expect(calls.map((call) => call.path)).toEqual(["/v1/capabilities"])
    }
  )

  describe("sign-in", () => {
    it("exchanges the code for a session and remembers when, not the code", async () => {
      const { provider, record, calls } = setUp(answering())

      await expect(provider.signIn("ABCD-EFGH-JKMN")).resolves.toEqual({
        status: "signed-in",
      })
      expect(calls[0]).toMatchObject({
        path: "/v1/sessions/browser",
        method: "POST",
        body: { code: "ABCD-EFGH-JKMN" },
        recover: false,
      })
      expect(record.refreshIsDue(NOW)).toBe(false)
      expect(JSON.stringify({ ...localStorage })).not.toContain("ABCD")
      expect(sessionStorage).toHaveLength(0)
    })

    it.each<[ApiError, object]>([
      [unauthenticated, { status: "refused" }],
      [
        {
          kind: "not-found",
          status: 404,
          code: "platform.route.not_found",
        },
        { status: "not-configured" },
      ],
      [{ kind: "not-found", status: 404 }, { status: "failed" }],
      [
        { kind: "terminal", status: 429, retryAfterSeconds: 30 },
        { status: "rate-limited", retryAfterSeconds: 30 },
      ],
      [{ kind: "terminal", status: 429 }, { status: "rate-limited" }],
      [{ kind: "forbidden", status: 403 }, { status: "wrong-origin" }],
      [{ kind: "terminal", status: 504 }, { status: "failed" }],
      [offline, { status: "unreachable" }],
    ])("tells the failures apart: %o", async (failure, outcome) => {
      const { provider, record } = setUp(answering(failure))

      await expect(provider.signIn("ABCD-EFGH-JKMN")).resolves.toEqual(outcome)
      expect(record.generation()).toBeNull()
    })

    it("says when the browser did not keep the cookie", async () => {
      const { provider } = setUp((request) =>
        request.path === "/v1/capabilities"
          ? Promise.reject({ kind: "revoked" } satisfies ApiError)
          : Promise.resolve(session)
      )

      await expect(provider.signIn("ABCD-EFGH-JKMN")).resolves.toEqual({
        status: "cookie-refused",
      })
    })
  })

  describe("sign-out", () => {
    it("ends the session at the server and forgets the record", async () => {
      const { provider, record, calls } = setUp(() =>
        Promise.resolve(undefined)
      )
      record.write({ sessionId: session.session_id, refreshedAt: NOW })

      await expect(provider.signOut()).resolves.toEqual({
        status: "signed-out",
      })
      expect(calls).toHaveLength(1)
      expect(calls[0]).toMatchObject({
        path: "/v1/sessions/browser",
        method: "DELETE",
        recover: false,
        keepalive: true,
      })
      expect(record.generation()).toBeNull()
    })

    it.each<[ApiError, string]>([
      [offline, "unreachable"],
      [{ kind: "terminal", status: 504 }, "failed"],
      [{ kind: "forbidden", status: 403 }, "failed"],
    ])(
      "keeps the session when the server did not confirm: %o",
      async (failure, status) => {
        const { provider, record } = setUp(answering(failure))
        record.write({ sessionId: session.session_id, refreshedAt: NOW })
        const before = record.generation()

        await expect(provider.signOut()).resolves.toEqual({ status })
        expect(record.generation()).toBe(before)
      }
    )
  })
})
