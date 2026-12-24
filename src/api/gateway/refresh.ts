import type { ApiError, ApiRevokedError } from "./errors"

/** What one refresh of the session reported. */
export type RefreshResult =
  /** The browser holds a fresh cookie. */
  | { status: "refreshed" }
  /**
   * The server refused the cookie it got. That is not the end of the session
   * yet: another tab may have replaced the cookie a moment ago.
   */
  | { status: "refused" }
  /** The refresh gave no verdict. The session stays as it is. */
  | { status: "failed"; error: ApiError }

/** What the gateway needs from the session it sends requests for. */
export interface SessionLink {
  /**
   * Names the state of the session. It changes with every sign-in, refresh
   * and sign-out, also with one of another tab.
   */
  generation(): string | null
  refresh(): Promise<RefreshResult>
  /** The server refused the session, the refresh and the repeated request. */
  onEnded(): void
}

/** What the requests that waited for one refresh learn from it. */
export interface Renewal {
  readonly renewed: boolean
  /** Reports the end of the session, once for all waiters of this refresh. */
  confirmEnd(): void
}

export interface RefreshCoordinator {
  /** Join the refresh in flight. Rejects when the refresh gave no verdict. */
  refreshOnce(): Promise<Renewal>
}

/** Own the one refresh in flight of this tab. */
export function createRefreshCoordinator(
  session: SessionLink
): RefreshCoordinator {
  let inFlight: Promise<Renewal> | null = null

  async function run(): Promise<Renewal> {
    const result = await session.refresh()
    if (result.status === "failed") throw result.error
    let reported = false
    return {
      renewed: result.status === "refreshed",
      confirmEnd() {
        if (reported) return
        reported = true
        session.onEnded()
      },
    }
  }

  return {
    refreshOnce() {
      inFlight ??= run().finally(() => {
        inFlight = null
      })
      return inFlight
    },
  }
}

/** How far one request is with its recovery from a 401. */
export interface RecoveryState {
  /** The generation of the session when the request was last sent. */
  sentWith: string | null
  /** The request was repeated because the session changed while it ran. */
  rejoined: boolean
  /** The one refresh the request waited for. */
  renewal?: Renewal
}

/**
 * Decide what a 401 means. `true` sends the request again, and `false` leaves
 * the 401 as the answer. Two tabs share one cookie, so a refusal can come from
 * a cookie that another tab has just replaced. The session is over only when
 * the refresh and the repeated request are refused too, and nobody signed in
 * meanwhile. Without a session there is nothing to recover.
 */
export function createRecovery(
  session: SessionLink | undefined
): (state: RecoveryState) => Promise<boolean> {
  if (session === undefined) return async () => false
  const refresh = createRefreshCoordinator(session)

  return async (state) => {
    const changed = session.generation() !== state.sentWith
    if (state.renewal === undefined) {
      if (changed && !state.rejoined) state.rejoined = true
      else state.renewal = await refresh.refreshOnce()
      return true
    }
    if (state.renewal.renewed || changed) return false
    state.renewal.confirmEnd()
    const revoked: ApiRevokedError = { kind: "revoked" }
    throw revoked
  }
}
