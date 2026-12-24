import { useState } from "react"
import { Button } from "@/components/ui/button"
import { describeWriteFailure } from "@/lib/request-failure"

interface Words {
  /** The state as the page finds it. */
  readonly is: string
  /** The state right after the change to it. */
  readonly done: string
  /** The button that asks for it. */
  readonly ask: string
}

/**
 * A state with two values that the server keeps for one document. The page
 * shows only what the server said: a failure leaves the last known state, so
 * the next click asks for the same change again.
 */
export function StoredState({
  initial,
  onStore,
  on,
  off,
  subject,
}: {
  readonly initial: boolean
  /** Answers with the state that the server stored. */
  readonly onStore: (next: boolean) => Promise<boolean>
  readonly on: Words
  readonly off: Words
  /** What changes, for the sentence about a failure. */
  readonly subject: string
}) {
  const [isOn, setIsOn] = useState(initial)
  const [hasChanged, setHasChanged] = useState(false)
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [now, other] = isOn ? [on, off] : [off, on]
  const refused = `The ${subject} was not changed.`

  async function store() {
    const next = !isOn
    setPending(true)
    setProblem(null)
    setHasChanged(false)
    try {
      const stored = await onStore(next)
      setIsOn(stored)
      setHasChanged(stored === next)
      if (stored !== next) setProblem(refused)
    } catch (failure) {
      setProblem(
        describeWriteFailure(failure, {
          refused,
          unknown: `the ${subject} was changed`,
        })
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-body" role="status">
        {hasChanged ? now.done : now.is}
      </p>
      <Button
        disabled={pending}
        focusableWhenDisabled
        onClick={() => void store()}
        variant="outline"
      >
        {other.ask}
      </Button>
      {problem === null ? null : (
        <p className="text-body text-destructive" role="alert">
          {problem}
        </p>
      )}
    </div>
  )
}
