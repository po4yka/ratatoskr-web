import type { Gateway, GatewayRequest } from "@/api/gateway/client"
import type { ApiError } from "@/api/gateway/errors"
import { createBrowserSession } from "./provider"
import { createSessionRecord, type SessionMark } from "./session-record"

export const HOUR = 60 * 60 * 1000
export const NOW = Date.UTC(2026, 11, 24)
export const session = {
  session_id: "018f0000-0000-7000-8000-00000000b001",
  user_id: "018f0000-0000-7000-8000-000000000001",
  issued_at: "2026-12-24T00:00:00Z",
  expires_at: "2026-12-31T00:00:00Z",
}
/** The note about `session` after a refresh at this time. */
export const markAt = (refreshedAt: number): SessionMark => ({
  sessionId: session.session_id,
  userId: session.user_id,
  refreshedAt,
})
export const offline: ApiError = { kind: "offline" }
export const unauthenticated: ApiError = {
  kind: "unauthenticated",
  status: 401,
}

type Answer = (request: GatewayRequest) => Promise<unknown>

/** A session provider over a gateway double that records its requests. */
export function setUp(answer: Answer, now = () => NOW) {
  const calls: GatewayRequest[] = []
  const gateway: Gateway = {
    request: ((request: GatewayRequest) => {
      calls.push(request)
      return answer(request)
    }) as Gateway["request"],
  }
  const record = createSessionRecord()
  const provider = createBrowserSession({ gateway, record, now })
  return { provider, record, calls }
}

export const answering =
  (failure?: ApiError): Answer =>
  () =>
    failure ? Promise.reject(failure) : Promise.resolve(session)
