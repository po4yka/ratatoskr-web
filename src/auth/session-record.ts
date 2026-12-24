/**
 * What the tabs of this browser know together about the session: which one it
 * is and when its cookie was last replaced. The credential is not here. It is
 * in a cookie that no script can read (ADR-0013), so this record is a note,
 * and never a proof that a session stands.
 */
const RECORD_KEY = "ratatoskr.session"

/** Stands in the place of the mark after the server ended the session. */
const ENDED = "ended"

const DAY = 24 * 60 * 60 * 1000

export interface SessionMark {
  readonly sessionId: string
  readonly userId: string
  /** When the cookie was last set, on the clock of this browser. */
  readonly refreshedAt: number
}

/**
 * What happened to the session outside this tab: the server ended it, the
 * user signed out, or a different session stands.
 */
export type SessionChange = "ended" | "signed-out" | "replaced"

/** Hears a change, and whose session stood in this tab before it. */
export type SessionListener = (
  change: SessionChange,
  userId: string | null
) => void

export interface SessionRecord {
  /** Changes with every sign-in, refresh and sign-out of any tab. */
  generation(): string | null
  /** The user of the session this tab stands on, when that is known. */
  userId(): string | null
  write(mark: SessionMark): void
  /** The user signed out. */
  clear(): void
  /** The server ended the session. */
  end(): void
  /** True a day after the last refresh, and when that time is not known. */
  refreshIsDue(now: number): boolean
  /** Report what other tabs do to the session. Answers how to stop. */
  watch(listener: SessionListener): () => void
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
      typeof value.userId === "string" &&
      typeof value.refreshedAt === "number"
      ? (value as SessionMark)
      : null
  } catch {
    return null
  }
}

const readMark = () => parse(readRaw())

export function createSessionRecord(): SessionRecord {
  // The session this tab stands on. A difference from storage is the work of
  // another tab, because this tab keeps the two equal when it writes.
  let known = readMark()

  function store(change: () => void) {
    try {
      change()
    } catch {
      // Without storage each tab refreshes on its own and learns from the
      // server, not from the other tabs, that the session ended.
    }
    known = readMark()
  }

  return {
    generation() {
      const raw = readRaw()
      return parse(raw) === null ? null : raw
    },
    userId: () => known?.userId ?? null,
    write(mark) {
      store(() => localStorage.setItem(RECORD_KEY, JSON.stringify(mark)))
    },
    clear() {
      store(() => localStorage.removeItem(RECORD_KEY))
    },
    end() {
      store(() => localStorage.setItem(RECORD_KEY, ENDED))
    },
    refreshIsDue(now) {
      const mark = readMark()
      if (mark === null || mark.refreshedAt > now) return true
      return now - mark.refreshedAt >= DAY
    },
    watch(listener) {
      const compare = () => {
        const before = known
        known = readMark()
        if (known?.sessionId === before?.sessionId) return
        // Without a mark that says otherwise it counts as a sign-out, because
        // that is the change after which nothing of the user stays.
        const gone = readRaw() === ENDED ? "ended" : "signed-out"
        listener(known === null ? gone : "replaced", before?.userId ?? null)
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
