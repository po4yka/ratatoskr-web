import {
  createContext,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react"
import type { UnsavedText } from "./unsaved"

export const UnsavedContext = createContext<UnsavedText | null>(null)

export interface Unsaved<T> {
  readonly value: T
  readonly set: Dispatch<SetStateAction<T>>
  /** This value is saved now, so it is what "unchanged" means from here on. */
  readonly settle: (saved: T) => void
  /** The value comes from before the end of an earlier session. */
  readonly restored: boolean
}

export interface UnsavedOptions<T> {
  /** Names the thing that is edited, for all editors of the client. */
  readonly key: string
  /** The value without a change of the user. */
  readonly initial: () => T
  /** Can refuse a kept value that turned out to be saved. */
  readonly isUnsaved?: (kept: T) => boolean
}

/**
 * The state of an editor that survives the end of the session: after a
 * sign-in of the same user, the editor with the same `key` starts from it.
 */
export function useUnsaved<T>({
  key,
  initial,
  isUnsaved = () => true,
}: UnsavedOptions<T>): Unsaved<T> {
  const store = useContext(UnsavedContext)
  if (store === null)
    throw new Error("useUnsaved must be used within an AuthProvider")

  const [clean, setClean] = useState(initial)
  const [restored, setRestored] = useState(() => {
    const kept = store.read(key) as T | undefined
    return kept !== undefined && isUnsaved(kept)
  })
  const [value, set] = useState(() =>
    restored ? (store.read(key) as T) : clean
  )

  useEffect(() => {
    if (Object.is(value, clean)) store.settle(key)
    else store.hold(key, value)
    return () => store.close(key)
  }, [store, key, value, clean])

  return {
    value,
    set,
    settle(saved) {
      setClean(saved)
      setRestored(false)
    },
    restored,
  }
}
