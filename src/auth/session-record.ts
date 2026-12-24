/**
 * What the tabs of this browser know together about the session: which one it
 * is and when its cookie was last replaced. The credential is not here. It is
 * in a cookie that no script can read (ADR-0013), so this record is a note,
 * and never a proof that a session stands.
 */
const RECORD_KEY = "ratatoskr.session"

const DAY = 24 * 60 * 60 * 1000

export interface SessionMark {
  readonly sessionId: string
  /** When the cookie was last set, on the clock of this browser. */
  readonly refreshedAt: number
}

/** What another tab did: it ended the session, or a different one stands. */
export type SessionChange = "ended" | "replaced"

export interface SessionRecord {
  /** Changes with every sign-in, refresh and sign-out of any tab. */
  generation(): string | null
  write(mark: SessionMark): void
  clear(): void
  /** True a day after the last refresh, and when that time is not known. */
  refreshIsDue(now: number): boolean
  /** Report what other tabs do to the session. Answers how to stop. */
  watch(listener: (change: SessionChange) => void): () => void
}

/** The browser can deny storage. The session itself works without it. */
function readRaw(): string | null {
  try {
    return localStorage.getItem(RECORD_KEY)
  } catch {
    return null
  }
}

function parse(raw: string | null): SessionMark | null {
  if (raw === null) return null
  try {
    const value = JSON.parse(raw) as Partial<SessionMark> | null
    return typeof value?.sessionId === "string" &&
      typeof value.refreshedAt === "number"
      ? { sessionId: value.sessionId, refreshedAt: value.refreshedAt }
      : null
  } catch {
    return null
  }
}

const sessionId = () => parse(readRaw())?.sessionId ?? null

export function createSessionRecord(): SessionRecord {
  // The session this tab stands on. A difference from storage is the work of
  // another tab, because this tab keeps the two equal when it writes.
  let known = sessionId()

  function store(change: () => void) {
    try {
      change()
    } catch {
      // Without storage each tab refreshes on its own and learns from the
      // server, not from the other tabs, that the session ended.
    }
    known = sessionId()
  }

  return {
    generation: readRaw,
    write({ sessionId: id, refreshedAt }) {
      store(() =>
        localStorage.setItem(
          RECORD_KEY,
          JSON.stringify({ sessionId: id, refreshedAt })
        )
      )
    },
    clear() {
      store(() => localStorage.removeItem(RECORD_KEY))
    },
    refreshIsDue(now) {
      const mark = parse(readRaw())
      if (mark === null || mark.refreshedAt > now) return true
      return now - mark.refreshedAt >= DAY
    },
    watch(listener) {
      const compare = () => {
        const current = sessionId()
        if (current === known) return
        known = current
        listener(current === null ? "ended" : "replaced")
      }
      window.addEventListener("storage", compare)
      // A page in the back/forward cache gets no storage event.
      window.addEventListener("pageshow", compare)
      return () => {
        window.removeEventListener("storage", compare)
        window.removeEventListener("pageshow", compare)
      }
    },
  }
}
