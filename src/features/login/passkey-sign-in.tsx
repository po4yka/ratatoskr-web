import { useEffect, useRef, useState } from "react"
import { useAuth } from "@/auth/auth-context"
import { supportsPasskeys } from "@/auth/webauthn"
import { Button } from "@/components/ui/button"
import {
  describePasskeyProblem,
  type PasskeyProblem,
} from "./passkey-sign-in-message"

function usePasskeySignIn() {
  const { signInWithPasskey } = useAuth()
  const attempt = useRef<AbortController | null>(null)
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<PasskeyProblem | null>(null)

  useEffect(() => () => attempt.current?.abort(), [])

  async function start() {
    if (pending) return
    // Made here and not in an effect: a click can come before the effects ran.
    const { signal } = (attempt.current = new AbortController())
    setPending(true)
    setProblem(null)
    const outcome = await signInWithPasskey(signal)
    if (signal.aborted) return
    setPending(false)
    if (outcome.status === "signed-in") return
    setProblem(outcome)
    // The button is about to go, and the code is the way on.
    if (outcome.status === "not-configured")
      document.getElementById("code")?.focus()
  }

  return { pending, problem, start }
}

/**
 * The passkey beside the code, never in place of it. Without a session the
 * client cannot read the capabilities, so the answer to the first attempt tells
 * whether this deployment has passkeys.
 */
export function PasskeySignIn() {
  const { pending, problem, start } = usePasskeySignIn()
  if (!supportsPasskeys()) return null
  return (
    <section
      aria-label="Passkey"
      className="flex flex-col gap-4 border-t border-border pt-6"
    >
      {problem === null ? null : (
        <p
          className="rounded-lg border border-destructive/30 bg-card p-3 text-body text-destructive"
          role="alert"
        >
          {describePasskeyProblem(problem)}
        </p>
      )}
      {problem?.status === "not-configured" ? null : (
        <Button
          disabled={pending}
          onClick={() => void start()}
          type="button"
          variant="outline"
        >
          {pending ? "Waiting for the passkey…" : "Sign in with a passkey"}
        </Button>
      )}
    </section>
  )
}
