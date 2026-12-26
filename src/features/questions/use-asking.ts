import { useState } from "react"
import { useIdempotencyKey } from "@/features/notes/use-idempotency-key"
import { describeAskFailure } from "./question-words"
import type { Family, Question } from "./questions-source"
import { useQuestionsSource } from "./use-questions-source"

/** Sends one question at a time. One that is sent again keeps its key. */
export function useAsking(onAsked: (question: Question) => void) {
  const source = useQuestionsSource()
  const idempotency = useIdempotencyKey()
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function ask(text: string, families: Family[]) {
    if (pending) return
    const question = text.trim()
    if (question === "") return setProblem("Write a question first.")
    setPending(true)
    setProblem(null)
    // No family means all of them.
    const body = { question, families }
    try {
      const asked = await source.ask(
        body,
        idempotency.keyFor(JSON.stringify(body))
      )
      idempotency.accepted()
      onAsked(asked)
    } catch (failure) {
      setProblem(describeAskFailure(failure))
    } finally {
      setPending(false)
    }
  }
  return { pending, problem, ask }
}
