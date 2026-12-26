import { useState } from "react"
import { describeChangeFailure } from "./feed-words"
import type { Feed, FeedChange } from "./feeds-source"
import { useFeedsSource } from "./use-feeds-source"

/** Sends one change of a feed at a time, and hands on what the server answered. */
export function useChange(id: string, onChanged: (feed: Feed) => void) {
  const source = useFeedsSource()
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function change(body: FeedChange): Promise<boolean> {
    if (pending) return false
    setPending(true)
    setProblem(null)
    try {
      onChanged(await source.change(id, body))
      return true
    } catch (failure) {
      setProblem(
        describeChangeFailure(failure, {
          refused: "The server did not take the change.",
          unknown: "the feed changed",
        })
      )
      return false
    } finally {
      setPending(false)
    }
  }
  return { pending, problem, change }
}
