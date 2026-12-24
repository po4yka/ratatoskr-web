import { useEffect, useRef, useState, type FormEvent } from "react"
import { makePasskey } from "@/auth/webauthn"
import {
  browserProblem,
  isName,
  nameProblem,
  saveProblem,
  startProblem,
  type AddingProblem,
} from "./adding-problem"
import type { PasskeysSource, PasskeySummary } from "./passkeys-source"

type Result = { added: PasskeySummary } | { problem: AddingProblem }

/** The three steps: the options, the authenticator, and the confirmation. */
async function addPasskey(
  source: PasskeysSource,
  { name, signal }: { name: string; signal: AbortSignal }
): Promise<Result> {
  if (!isName(name)) return { problem: nameProblem }
  let options: unknown
  try {
    options = (await source.start())?.public_key
  } catch (failure) {
    return { problem: startProblem(failure) }
  }
  let credential: unknown
  try {
    credential = await makePasskey(options, signal)
  } catch (cause) {
    return { problem: browserProblem(cause) }
  }
  try {
    const added = await source.add({ name, credential })
    if (added !== undefined) return { added }
    return { problem: saveProblem({ kind: "offline" }) }
  } catch (failure) {
    return { problem: saveProblem(failure) }
  }
}

/** The form that adds a passkey. An open question ends with the page. */
export function useAdding(
  source: PasskeysSource,
  onAdded: (added: PasskeySummary) => void
) {
  const field = useRef<HTMLInputElement>(null)
  const attempt = useRef<AbortController | null>(null)
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<AddingProblem | null>(null)

  useEffect(() => () => attempt.current?.abort(), [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    const { signal } = (attempt.current = new AbortController())
    setPending(true)
    setProblem(null)
    const input = field.current!
    const name = input.value.trim()
    const result = await addPasskey(source, { name, signal })
    if (signal.aborted) return
    setPending(false)
    if ("added" in result) {
      input.value = ""
      onAdded(result.added)
      return
    }
    setProblem(result.problem)
    if (result.problem.about === "name") input.focus()
  }

  return { field, pending, problem, submit }
}
