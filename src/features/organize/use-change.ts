import { useState } from "react"

/** One change at a time, and what the page says about the last one. */
export function useChange() {
  const [pending, setPending] = useState(false)
  const [outcome, setOutcome] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  /** Answers whether the change stands. `change` resolves with its sentence. */
  async function run(
    change: () => Promise<string>,
    describe: (failure: unknown) => string
  ): Promise<boolean> {
    if (pending) return false
    setPending(true)
    setOutcome(null)
    setProblem(null)
    try {
      setOutcome(await change())
      return true
    } catch (failure) {
      setProblem(describe(failure))
      return false
    } finally {
      setPending(false)
    }
  }

  return { pending, outcome, problem, run, say: setOutcome }
}

export type Change = ReturnType<typeof useChange>
