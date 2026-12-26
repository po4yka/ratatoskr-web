import { useCallback, useEffect, useState } from "react"
import type { HttpApiError } from "@/api/gateway/errors"
import { isNotFound } from "@/lib/request-failure"
import { useList } from "@/lib/use-list"
import type { Question } from "./questions-source"
import { useQuestionsSource } from "./use-questions-source"

const WAIT_MS = 2000
const PATIENCE_MS = 120_000

const isOpen = (question: Question | null) =>
  question !== null && question.finished_at == null

/** The time to the next read. A server that asks for a longer one gets it. */
function waitAfter(failure: unknown): number {
  const { retryAfterSeconds = 0 } = (failure ?? {}) as Partial<HttpApiError>
  return Math.max(WAIT_MS, retryAfterSeconds * 1000)
}

/**
 * One question. Until it has ended it is read every 2 seconds for 2 minutes,
 * and after that once each time when the user looks.
 */
export function useQuestion(id: string) {
  const source = useQuestionsSource()
  const record = useList(
    useCallback(
      (signal: AbortSignal) => source.question(id, signal),
      [source, id]
    )
  )
  const [newer, setNewer] = useState<Question | null>(null)
  /** Of the last quiet read. What stands on the page is older then. */
  const [failure, setFailure] = useState<unknown>(null)
  const [hasStopped, setHasStopped] = useState(false)
  const [looks, setLooks] = useState(0)
  const value = newer ?? record.value
  const isGone = isNotFound(failure)
  const isWaiting = isOpen(value) && !isGone

  useEffect(() => {
    if (!isWaiting) return undefined
    const request = new AbortController()
    const end = Date.now() + PATIENCE_MS
    let timer = 0
    async function read() {
      let problem: unknown = null
      try {
        const question = await source.question(id, request.signal)
        if (!request.signal.aborted) setNewer(question)
      } catch (error) {
        problem = error
      }
      if (request.signal.aborted) return
      setFailure(problem)
      const wait = waitAfter(problem)
      if (looks > 0 || Date.now() + wait > end) setHasStopped(true)
      else timer = window.setTimeout(() => void read(), wait)
    }
    timer = window.setTimeout(() => void read(), looks > 0 ? 0 : WAIT_MS)
    return () => {
      request.abort()
      window.clearTimeout(timer)
    }
  }, [source, id, isWaiting, looks])

  const look = useCallback(() => setLooks((count) => count + 1), [])
  const isResting = isWaiting && hasStopped
  useEffect(() => {
    if (!isResting) return undefined
    window.addEventListener("focus", look)
    return () => window.removeEventListener("focus", look)
  }, [isResting, look])

  return {
    record: isGone
      ? { ...record, value: null, failure, hasFailed: true, pending: false }
      : { ...record, value },
    failure: isWaiting ? failure : null,
    /** The reads have stopped, and the answer is still to come. */
    isResting,
    look,
  }
}
