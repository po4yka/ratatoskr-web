import { useEffect, useRef, useState } from "react"
import { isInvalid } from "./request-failure"

export interface TextPage {
  readonly text: string | null
  readonly next_cursor: string | null
}

/**
 * A text that comes in pages. Its first page is there already. When the server
 * refuses the place, the text has changed, and the next try reads it anew.
 */
export function useLongText(
  first: TextPage,
  load: (cursor: string | null, signal: AbortSignal) => Promise<TextPage>
) {
  const [{ text, next_cursor }, setPage] = useState(first)
  const [failure, setFailure] = useState<unknown>(null)
  const [pending, setPending] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])

  function more() {
    if (pending) return
    const isAnew = isInvalid(failure)
    const { signal } = (request.current = new AbortController())
    setPending(true)
    setFailure(null)
    load(isAnew ? null : next_cursor, signal).then(
      (page) => {
        if (signal.aborted) return
        setPending(false)
        setPage({
          text: isAnew ? page.text : `${text ?? ""}${page.text ?? ""}`,
          next_cursor: page.next_cursor,
        })
      },
      (reason: unknown) => {
        if (signal.aborted) return
        setPending(false)
        setFailure(reason)
      }
    )
  }

  return { text, hasMore: next_cursor !== null, failure, pending, more }
}
