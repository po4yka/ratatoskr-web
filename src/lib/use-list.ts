import { useCallback, useEffect, useState } from "react"

interface Answer<Value> {
  readonly value: Value | null
  readonly failure: unknown
  readonly isDone: boolean
}

/**
 * What `load` reads. A refresh and a failed one leave the value that stands,
 * and only the newest read counts. The caller keeps `load` stable.
 */
export function useList<Value>(load: (signal: AbortSignal) => Promise<Value>) {
  const [turn, setTurn] = useState(0)
  const [answer, setAnswer] = useState<
    Answer<Value> & { readonly load: unknown; readonly turn: number }
  >({ value: null, failure: null, isDone: false, load, turn })

  useEffect(() => {
    const request = new AbortController()
    const settle = (next: Partial<Answer<Value>>) => {
      if (request.signal.aborted) return
      setAnswer((current) => ({
        value: current.load === load ? current.value : null,
        failure: null,
        ...next,
        isDone: true,
        load,
        turn,
      }))
    }
    load(request.signal).then(
      (value) => settle({ value }),
      (failure: unknown) => settle({ failure })
    )
    return () => request.abort()
  }, [load, turn])

  const refresh = useCallback(() => setTurn((current) => current + 1), [])
  const isCurrent = answer.load === load
  return {
    value: isCurrent ? answer.value : null,
    failure: isCurrent && answer.turn === turn ? answer.failure : null,
    hasFailed: isCurrent && answer.turn === turn && answer.failure !== null,
    pending: !(isCurrent && answer.isDone && answer.turn === turn),
    refresh,
  }
}
