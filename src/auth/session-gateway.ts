import {
  createGateway,
  type Gateway,
  type GatewayDeps,
} from "@/api/gateway/client"
import { createBrowserSession, type AuthProvider } from "./provider"
import { createSessionRecord, type SessionListener } from "./session-record"

export interface SessionWiring {
  /** The gateway of every feature call and of the session calls. */
  gateway: Gateway
  provider: AuthProvider
  /** The user of the session, when this browser knows it. */
  userId(): string | null
  /**
   * Report a session that ended or changed without an action in this tab.
   * Answers how to stop.
   */
  watch(listener: SessionListener): () => void
}

/**
 * Compose the one session gateway. It sends the cookie, and after a 401 it
 * asks the provider for a refresh. When the server refuses the session for
 * good, the record goes, which reaches the other tabs, and this tab is told.
 */
export function wireSessions(
  deps: Omit<GatewayDeps, "session">
): SessionWiring {
  const record = createSessionRecord()
  const listeners = new Set<SessionListener>()

  const gateway = createGateway({
    ...deps,
    session: {
      generation: record.generation,
      // The gateway and the provider need each other. Nothing calls this
      // before the first request, and by then the provider exists.
      refresh: () => provider.refresh(),
      onEnded() {
        const userId = record.userId()
        record.end()
        for (const listener of listeners) listener("ended", userId)
      },
    },
  })
  const provider = createBrowserSession({ gateway, record })

  return {
    gateway,
    provider,
    userId: record.userId,
    watch(listener) {
      listeners.add(listener)
      const stop = record.watch(listener)
      return () => {
        listeners.delete(listener)
        stop()
      }
    },
  }
}
