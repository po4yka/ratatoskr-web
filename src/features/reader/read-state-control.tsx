import { useState } from "react"
import { useCapabilities } from "@/capabilities/capabilities-context"
import { evaluateGate } from "@/capabilities/gating"
import { Button } from "@/components/ui/button"
import { describeWriteFailure } from "@/lib/request-failure"
import type { ReaderSource, ReadState } from "./reader-source"

const WORDS: Readonly<
  Record<
    ReadState,
    { is: string; done: string; next: ReadState; change: string }
  >
> = {
  read: {
    is: "Read",
    done: "Marked as read.",
    next: "unread",
    change: "Mark as unread",
  },
  unread: {
    is: "Unread",
    done: "Marked as unread.",
    next: "read",
    change: "Mark as read",
  },
}

/** Whether the user has read the analysis, as the server knows it. */
export function ReadStateControl({
  source,
  initial,
}: {
  readonly source: ReaderSource
  readonly initial: ReadState
}) {
  const gate = evaluateGate(
    { requires: "library.read_state" },
    useCapabilities()
  )
  const [state, setState] = useState(initial)
  const [hasChanged, setHasChanged] = useState(false)
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const words = WORDS[state]

  async function store() {
    setPending(true)
    setProblem(null)
    try {
      const answer = await source.setReadState(words.next)
      setState(answer?.read_state ?? state)
      setHasChanged(answer !== undefined)
    } catch (failure) {
      setHasChanged(false)
      setProblem(
        describeWriteFailure(failure, {
          refused: "The read state was not changed.",
          unknown: "the read state was changed",
        })
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-body" role="status">
        {hasChanged ? words.done : words.is}
      </p>
      {gate.state === "available" ? (
        <Button
          disabled={pending}
          focusableWhenDisabled
          onClick={() => void store()}
          variant="outline"
        >
          {words.change}
        </Button>
      ) : (
        <p className="text-body text-muted-foreground">
          Your deployment does not store what you read at the moment.
        </p>
      )}
      {problem === null ? null : (
        <p className="text-body text-destructive" role="alert">
          {problem}
        </p>
      )}
    </div>
  )
}
