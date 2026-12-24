import { beforeEach, describe, expect, it, vi } from "vitest"
import {
  baseDeps,
  envelope,
  jsonResponse,
} from "@/api/gateway/gateway-fixtures"
import { NOW } from "./provider-fixtures"
import { createSessionRecord } from "./session-record"
import { wireSessions } from "./session-gateway"

const session = {
  session_id: "018f0000-0000-7000-8000-00000000b001",
  user_id: "018f0000-0000-7000-8000-000000000001",
  issued_at: "2026-12-24T00:00:00Z",
  expires_at: "2026-12-31T00:00:00Z",
}

describe("the wired session", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("replaces the cookie after a 401 and finishes the request", async () => {
    const urls: string[] = []
    let fresh = false
    const { gateway } = wireSessions(
      baseDeps(async (url) => {
        urls.push(new URL(url).pathname)
        if (url.endsWith("/refresh")) {
          fresh = true
          return jsonResponse(200, session)
        }
        return fresh ? jsonResponse(200, {}) : jsonResponse(401, envelope())
      })
    )

    await expect(gateway.request({ path: "/v1/sites" })).resolves.toEqual({})
    expect(urls).toEqual([
      "/v1/sites",
      "/v1/sessions/browser/refresh",
      "/v1/sites",
    ])
  })

  it("ends the session once when the server refuses it for good, and tells the other tabs", async () => {
    const other = createSessionRecord()
    other.write({
      sessionId: session.session_id,
      userId: session.user_id,
      refreshedAt: NOW,
    })
    const { gateway, watch } = wireSessions(
      baseDeps(() => Promise.resolve(jsonResponse(401, envelope())))
    )
    const listener = vi.fn()
    const stop = watch(listener)

    await expect(gateway.request({ path: "/v1/sites" })).rejects.toEqual({
      kind: "revoked",
    })
    expect(listener.mock.calls).toEqual([["ended", session.user_id]])
    expect(other.generation()).toBeNull()

    stop()
    await expect(gateway.request({ path: "/v1/sites" })).rejects.toEqual({
      kind: "revoked",
    })
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
