import { useCallback, useEffect, useRef, useState } from "react"
import type { ApiError } from "@/api/gateway/errors"
import type { CursorPage } from "./cursor-page"

interface Loaded<Item> {
  readonly load: unknown
  /** Null until the first page came. */
  readonly items: readonly Item[] | null
  readonly next: string | null
  readonly failure: unknown
  readonly hasFailed: boolean
  readonly pending: boolean
}

const nothing = (load: unknown) => ({
  load,
  items: null,
  next: null,
  failure: null,
  hasFailed: false,
  pending: true,
})

const isInvalid = (failure: unknown) =>
  (failure as Partial<ApiError> | null)?.kind === "invalid"

/**
 * A listing that grows by its cursor. A failed page leaves the ones before it.
 * The caller keeps `load` stable: another one starts another listing.
 */
export function useCursorList<Item>(
  load: (
    cursor: string | null,
    signal: AbortSignal
  ) => Promise<CursorPage<Item>>
) {
  const [state, setState] = useState<Loaded<Item>>(() => nothing(load))
  const request = useRef<AbortController | null>(null)

  const read = useCallback(
    (cursor: string | null, before: readonly Item[]) => {
      request.current?.abort()
      const { signal } = (request.current = new AbortController())
      load(cursor, signal).then(
        ({ items, next_cursor }) => {
          if (signal.aborted) return
          setState({
            ...nothing(load),
            items: [...before, ...items],
            next: next_cursor ?? null,
            pending: false,
          })
        },
        (failure: unknown) => {
          if (signal.aborted) return
          setState((current) => ({
            ...(current.load === load ? current : nothing(load)),
            failure,
            hasFailed: true,
            pending: false,
          }))
        }
      )
    },
    [load]
  )

  useEffect(() => {
    read(null, [])
    return () => request.current?.abort()
  }, [read])

  // An answer to another question than the one of now is no answer.
  const now = state.load === load ? state : nothing(load)
  const { items, next, failure, hasFailed, pending } = now
  function more() {
    setState({ ...now, failure: null, hasFailed: false, pending: true })
    // A place that the server does not know any more leads nowhere.
    if (isInvalid(failure)) read(null, [])
    else read(next, items ?? [])
  }

  return {
    items: items ?? [],
    isLoaded: items !== null,
    failure,
    hasFailed,
    pending,
    hasMore: next !== null,
    more,
  }
}
