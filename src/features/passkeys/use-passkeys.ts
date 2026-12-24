import { useCallback, useEffect, useRef, useState } from "react"
import { describeFailure } from "@/lib/request-failure"
import type { PasskeysSource, PasskeySummary } from "./passkeys-source"

type Passkeys = readonly PasskeySummary[]

/** The passkeys of the page: null until the server has named them once. */
export function usePasskeys(source: PasskeysSource) {
  const [passkeys, setPasskeys] = useState<Passkeys | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [pending, setPending] = useState(true)
  const newest = useRef(0)

  const read = useCallback(() => {
    const turn = ++newest.current
    const settle = (next: Passkeys | null, text: string | null) => {
      if (turn !== newest.current) return false
      if (next !== null) setPasskeys(next)
      setProblem(text)
      setPending(false)
      return next !== null
    }
    return source.list().then(
      (next) => settle(next, null),
      (failure: unknown) =>
        settle(null, describeFailure(failure, "The passkeys could not load."))
    )
  }, [source])

  useEffect(() => {
    void read()
    return () => {
      newest.current += 1
    }
  }, [read])

  function refresh() {
    setPending(true)
    return read()
  }

  /**
   * Show what the server confirmed, and read the list again: a read that is on
   * its way may not know the change yet. The caller can hold an old render,
   * because an authenticator takes its time, so nothing here reads the state.
   */
  function change(apply: (current: Passkeys) => Passkeys) {
    setPasskeys((current) => current && apply(current))
    void refresh()
  }

  return {
    passkeys,
    problem,
    pending,
    refresh,
    add: (added: PasskeySummary) => change((current) => [...current, added]),
    remove: (removed: PasskeySummary) =>
      change((current) =>
        current.filter(({ passkey_id }) => passkey_id !== removed.passkey_id)
      ),
  }
}
