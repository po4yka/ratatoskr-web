import { useCallback, useEffect, useRef, useState } from "react"
import type { CursorPage } from "./cursor-page"
import { isInvalid } from "./request-failure"

interface Loaded<Item> {
  readonly load: unknown
  /** Null until the first page came. */
  readonly items: readonly Item[] | null
  readonly next: string | null
  readonly failure: unknown
  readonly hasFailed: boolean
  readonly pending: boolean
  /** The server refused the old place, so this is the first page again. */
  readonly hasRestarted: boolean
}

type Load<Item> = (
  cursor: string | null,
  signal: AbortSignal
) => Promise<CursorPage<Item>>

const nothing = (load: unknown) => ({
  load,
  items: null,
  next: null,
  failure: null,
  hasFailed: false,
  pending: true,
  hasRestarted: false,
})

/** One page, or the first one when the server refuses an old place. */
async function pageAt<Item>(
  load: Load<Item>,
  {
    cursor,
    signal,
    isRestarting,
  }: {
    readonly cursor: string | null
    readonly signal: AbortSignal
    readonly isRestarting: boolean
  }
) {
  try {
    return { page: await load(cursor, signal), hasRestarted: false }
  } catch (failure) {
    if (!isRestarting || cursor === null || !isInvalid(failure)) throw failure
    return { page: await load(null, signal), hasRestarted: true }
  }
}

/**
 * A listing that grows by its cursor. A failed page leaves the ones before it.
 * The caller keeps `load` stable: another one starts another listing. With
 * `isRestarting` an old cursor starts the listing again, once for each try.
 */
export function useCursorList<Item>(load: Load<Item>, isRestarting = false) {
  const [state, setState] = useState<Loaded<Item>>(() => nothing(load))
  const request = useRef<AbortController | null>(null)

  const read = useCallback(
    (cursor: string | null, before: readonly Item[]) => {
      request.current?.abort()
      const { signal } = (request.current = new AbortController())
      pageAt(load, { cursor, signal, isRestarting }).then(
        ({ page: { items, next_cursor }, hasRestarted }) => {
          if (signal.aborted) return
          setState({
            ...nothing(load),
            items: hasRestarted ? items : [...before, ...items],
            next: next_cursor ?? null,
            pending: false,
            hasRestarted,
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
    [load, isRestarting]
  )

  useEffect(() => {
    read(null, [])
    return () => request.current?.abort()
  }, [read])

  /** Reads from the start. What stands stays until the answer comes. */
  const refresh = useCallback(() => {
    setState((current) => ({
      ...(current.load === load ? current : nothing(load)),
      failure: null,
      hasFailed: false,
      pending: true,
    }))
    read(null, [])
  }, [load, read])

  // An answer to another question than the one of now is no answer.
  const now = state.load === load ? state : nothing(load)
  const { items, next, failure, hasFailed, pending, hasRestarted } = now
  function more() {
    // A place that the server does not know any more leads nowhere.
    if (isInvalid(failure)) return refresh()
    setState({ ...now, failure: null, hasFailed: false, pending: true })
    read(next, items ?? [])
  }

  return {
    items: items ?? [],
    isLoaded: items !== null,
    failure,
    hasFailed,
    pending,
    hasMore: next !== null,
    hasRestarted,
    more,
    refresh,
  }
}
