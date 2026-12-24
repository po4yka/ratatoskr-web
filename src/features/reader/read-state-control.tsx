import { useState } from "react"
import { useCapabilities } from "@/capabilities/capabilities-context"
import { evaluateGate } from "@/capabilities/gating"
import { Button } from "@/components/ui/button"
import { describeWriteFailure } from "@/lib/request-failure"
import type { ReaderSource, ReadState } from "./reader-source"

const CHOICES: readonly { state: ReadState; label: string; done: string }[] = [
  { state: "read", label: "Mark as read", done: "Marked as read." },
  { state: "unread", label: "Mark as unread", done: "Marked as unread." },
]

/**
 * Stores whether the user has read the analysis. The answer about an analysis
 * does not hold its state, so both choices stand until the server has named it.
 */
export function ReadStateControl({
  source,
}: {
  readonly source: ReaderSource
}) {
  const gate = evaluateGate(
    { requires: "library.read_state" },
    useCapabilities()
  )
  const [stored, setStored] = useState<ReadState | null>(null)
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function store(state: ReadState) {
    setPending(true)
    setProblem(null)
    try {
      const answer = await source.setReadState(state)
      setStored(answer?.read_state ?? null)
    } catch (failure) {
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

  if (gate.state !== "available")
    return (
      <p className="text-body text-muted-foreground">
        Your deployment does not store what you read at the moment.
      </p>
    )
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-body empty:hidden" role="status">
        {CHOICES.find(({ state }) => state === stored)?.done}
      </p>
      {CHOICES.filter(({ state }) => state !== stored).map(
        ({ state, label }) => (
          <Button
            disabled={pending}
            key={state}
            onClick={() => void store(state)}
            variant="outline"
          >
            {label}
          </Button>
        )
      )}
      {problem === null ? null : (
        <p className="text-body text-destructive" role="alert">
          {problem}
        </p>
      )}
    </div>
  )
}
