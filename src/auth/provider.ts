import type { Gateway, GatewayRequest } from "@/api/gateway/client"
import type { ApiError, HttpApiError } from "@/api/gateway/errors"
import type { RefreshResult } from "@/api/gateway/refresh"
import type { components, paths } from "@/api/generated/schema"
import { exclusive } from "./session-lock"
import type { SessionRecord } from "./session-record"

type BrowserSession = components["schemas"]["BrowserSession"]
type OpenBrowserSession = components["schemas"]["OpenBrowserSession"]

/**
 * Where the session stands: the server accepted the cookie, it refused it, or
 * it gave no usable answer.
 */
export type SessionStatus = "authenticated" | "unauthenticated" | "unreachable"

/** How a sign-in ended. Each failure has its own way forward. */
export type SignInOutcome =
  | { status: "signed-in" }
  /** The code is wrong, used, replaced or expired. */
  | { status: "refused" }
  | { status: "rate-limited"; retryAfterSeconds?: number }
  /** The deployment has no web origin, so it offers no browser sign-in. */
  | { status: "not-configured" }
  /** The page runs at another address than the one the server accepts. */
  | { status: "wrong-origin" }
  /** The server opened a session, and the browser did not keep its cookie. */
  | { status: "cookie-refused" }
  | { status: "unreachable" }
  | { status: "failed" }

/** How a sign-out ended. Only the server can end the session. */
export type SignOutOutcome =
  { status: "signed-out" } | { status: "unreachable" } | { status: "failed" }

export interface AuthProvider {
  /** Ask the server whether a session stands. */
  probe(): Promise<SessionStatus>
  /** Exchange the one-time code of the bot for a session. */
  signIn(code: string): Promise<SignInOutcome>
  /** End the session at the server. */
  signOut(): Promise<SignOutOutcome>
  /** Replace the cookie of the session, for the gateway after a 401. */
  refresh(): Promise<RefreshResult>
  /** Replace the cookie when the last time is a day ago. Never rejects. */
  keepFresh(): Promise<void>
}

export interface BrowserSessionDeps {
  gateway: Gateway
  record: SessionRecord
  now?: () => number
}

const PROBE_PATH: keyof paths = "/v1/capabilities"
const SESSION_PATH: keyof paths = "/v1/sessions/browser"
const REFRESH_PATH: keyof paths = "/v1/sessions/browser/refresh"

/** A call that hangs holds the lock of all tabs, so it has to end. */
const CALL_TIMEOUT = 15_000

/** The code of a deployment without a web origin (Platform ADR-0018). */
const NO_SUCH_ROUTE = "platform.route.not_found"

/** The typed failure, or `offline` for a call that got no answer in time. */
function failureOf(cause: unknown): ApiError {
  return typeof cause === "object" && cause !== null && "kind" in cause
    ? (cause as ApiError)
    : { kind: "offline" }
}

const isMissingRoute = (failure: ApiError) =>
  "code" in failure && failure.code === NO_SUCH_ROUTE

function signInFailure(cause: unknown): SignInOutcome {
  const failure = failureOf(cause)
  if (failure.kind === "offline") return { status: "unreachable" }
  if (failure.kind === "unauthenticated") return { status: "refused" }
  if (failure.kind === "forbidden") return { status: "wrong-origin" }
  if (isMissingRoute(failure)) return { status: "not-configured" }
  return "status" in failure && failure.status === 429
    ? rateLimited(failure)
    : { status: "failed" }
}

function rateLimited(failure: HttpApiError): SignInOutcome {
  const { retryAfterSeconds } = failure
  return retryAfterSeconds === undefined
    ? { status: "rate-limited" }
    : { status: "rate-limited", retryAfterSeconds }
}

/**
 * `refused` when the server will not renew this session: it knows none for the
 * cookie, it accepts no request of this page, or it has no browser sessions.
 */
function refreshFailure(cause: unknown): RefreshResult {
  const error = failureOf(cause)
  const refused =
    error.kind === "unauthenticated" ||
    error.kind === "forbidden" ||
    isMissingRoute(error)
  return refused ? { status: "refused" } : { status: "failed", error }
}

/**
 * The browser session of Platform: a one-time code opens it, and an HttpOnly
 * cookie carries it (ADR-0013). This module never sees the credential.
 */
export function createBrowserSession({
  gateway,
  record,
  now = Date.now,
}: BrowserSessionDeps): AuthProvider {
  function call(
    request: Pick<GatewayRequest, "path" | "method" | "body">
  ): Promise<BrowserSession | undefined> {
    return gateway.request<BrowserSession>({
      ...request,
      recover: false,
      keepalive: true,
      signal: AbortSignal.timeout(CALL_TIMEOUT),
    })
  }

  function remember(session: BrowserSession | undefined) {
    if (session === undefined) throw new Error("The session has no body.")
    record.write({
      sessionId: session.session_id,
      userId: session.user_id,
      refreshedAt: now(),
    })
  }

  async function replaceCookie(): Promise<RefreshResult> {
    try {
      remember(await call({ path: REFRESH_PATH, method: "POST" }))
      return { status: "refreshed" }
    } catch (cause) {
      return refreshFailure(cause)
    }
  }

  async function probe(): Promise<SessionStatus> {
    try {
      await gateway.request({ path: PROBE_PATH })
      return "authenticated"
    } catch (cause) {
      const { kind } = failureOf(cause)
      return kind === "unauthenticated" || kind === "revoked"
        ? "unauthenticated"
        : "unreachable"
    }
  }

  return {
    probe,

    async signIn(code) {
      const body: OpenBrowserSession = { code }
      const failure = await exclusive(async () => {
        try {
          remember(await call({ path: SESSION_PATH, method: "POST", body }))
          return null
        } catch (cause) {
          return signInFailure(cause)
        }
      })
      if (failure !== null) return failure
      // The cookie is invisible here, so only a request can show that the
      // browser kept it. Without this the user would land on an empty sign-in
      // page and not know why.
      return (await probe()) === "unauthenticated"
        ? { status: "cookie-refused" }
        : { status: "signed-in" }
    },

    signOut() {
      return exclusive(async () => {
        try {
          await call({ path: SESSION_PATH, method: "DELETE" })
        } catch (cause) {
          return failureOf(cause).kind === "offline"
            ? { status: "unreachable" }
            : { status: "failed" }
        }
        record.clear()
        return { status: "signed-out" }
      })
    },

    refresh() {
      const before = record.generation()
      return exclusive(async () => {
        const current = record.generation()
        if (current === before) return replaceCookie()
        // Another tab was faster while this one waited for the lock.
        return { status: current === null ? "refused" : "refreshed" }
      })
    },

    async keepFresh() {
      if (!record.refreshIsDue(now())) return
      await exclusive(async () => {
        // The result does not matter: the next attempt comes within the hour,
        // and a request that meets a 401 gets the verdict itself.
        if (record.refreshIsDue(now())) await replaceCookie()
      })
    },
  }
}
