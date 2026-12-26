import { useCallback, useEffect, useState } from "react"
import { useList } from "@/lib/use-list"
import type { Feed } from "./feeds-source"
import { useAgain } from "./use-again"
import { useFeedsSource } from "./use-feeds-source"

/**
 * One feed: the first read, and then the newest answer to a change or to a
 * quiet read. Platform takes a new feed up by itself, so the page looks again
 * until the first read has ended. A quiet read that fails is tried again.
 */
export function useFeed(id: string) {
  const source = useFeedsSource()
  const record = useList(
    useCallback((signal: AbortSignal) => source.feed(id, signal), [source, id])
  )
  const [newer, accept] = useState<Feed | null>(null)
  const [turn, setTurn] = useState(0)
  const value = newer ?? record.value

  useEffect(() => {
    if (turn === 0) return undefined
    const request = new AbortController()
    const settle = (feed: Feed | null) => {
      if (request.signal.aborted) return
      if (feed !== null) accept(feed)
      setTurn(0)
    }
    source.feed(id, request.signal).then(settle, () => settle(null))
    return () => request.abort()
  }, [source, id, turn])

  useAgain(
    value?.state === "pending" && turn === 0,
    useCallback(() => setTurn(1), [])
  )
  return {
    record: { ...record, value },
    /** Takes the answer to a change. An older quiet read does not replace it. */
    accept: useCallback((feed: Feed) => {
      setTurn(0)
      accept(feed)
    }, []),
  }
}
