/**
 * The unsaved text of the open editors. It outlives the page that shows it
 * while a user signs in again, and it is in the memory of this tab alone: a
 * reload ends it, and no storage and no server gets it.
 */
export interface UnsavedText {
  /** The session of this user ended under the editors: keep what they hold. */
  keep(userId: string | null): void
  /** This user signed in. The text of anybody else goes. */
  claim(userId: string | null): void
  /** The user signed out, so nothing stays. */
  clear(): void
  /** What an editor held when the session ended. */
  read(key: string): unknown
  /** An open editor has this unsaved value. */
  hold(key: string, value: unknown): void
  /** An open editor has nothing unsaved. */
  settle(key: string): void
  /** An editor closed in a session that goes on. */
  close(key: string): void
}

export function createUnsavedText(): UnsavedText {
  const open = new Map<string, unknown>()
  const kept = new Map<string, unknown>()
  let owner: string | null = null

  function claim(userId: string | null) {
    if (owner !== userId) kept.clear()
    owner = userId
  }

  return {
    claim,
    keep(userId) {
      if (open.size === 0) return
      claim(userId)
      // Without a known user nobody could prove later that it is theirs.
      if (userId !== null) for (const [key, value] of open) kept.set(key, value)
      open.clear()
    },
    clear() {
      open.clear()
      claim(null)
      kept.clear()
    },
    read: (key) => kept.get(key),
    hold(key, value) {
      kept.delete(key)
      open.set(key, value)
    },
    settle(key) {
      kept.delete(key)
      open.delete(key)
    },
    close(key) {
      open.delete(key)
    },
  }
}
