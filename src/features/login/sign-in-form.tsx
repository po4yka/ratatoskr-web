import { useRef, useState, type FormEvent } from "react"
import { useAuth } from "@/auth/auth-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  describeSignInProblem,
  isWholeCode,
  type SignInProblem,
} from "./sign-in-message"

/** The attempt of the form: its pending state and how the last one failed. */
function useSignInForm() {
  const { signIn } = useAuth()
  const field = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<SignInProblem | null>(null)

  async function attempt(code: string): Promise<SignInProblem | null> {
    if (!isWholeCode(code)) return { status: "incomplete" }
    const outcome = await signIn(code)
    return outcome.status === "signed-in" ? null : outcome
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setProblem(null)
    const result = await attempt(field.current?.value ?? "")
    setPending(false)
    setProblem(result)
    if (result !== null) field.current?.focus()
  }

  return { field, pending, problem, submit }
}

const isAboutTheCode = (problem: SignInProblem | null) =>
  problem?.status === "refused" || problem?.status === "incomplete"

/** The exchange of the one-time code that the Telegram bot shows. */
export function SignInForm() {
  const { field, pending, problem, submit } = useSignInForm()

  return (
    // Native validation runs: an empty submit is answered by the browser
    // before this handler fires.
    <form
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="code">Sign-in code</Label>
        <Input
          ref={field}
          id="code"
          name="code"
          type="text"
          autoComplete="one-time-code"
          autoCapitalize="characters"
          autoCorrect="off"
          autoFocus
          spellCheck={false}
          placeholder="XXXX-XXXX-XXXX"
          required={true}
          readOnly={pending}
          aria-invalid={isAboutTheCode(problem) || undefined}
          aria-describedby="sign-in-problem code-help"
          className="font-mono"
        />
        <p id="code-help" className="text-caption text-muted-foreground">
          Send /login to the Ratatoskr bot in Telegram and enter the code that
          it answers with. The code works once and for five minutes. Do not give
          it to anybody: whoever enters it is signed in as you.
        </p>
      </div>

      {problem !== null && (
        <p
          id="sign-in-problem"
          role="alert"
          className="rounded-lg border border-destructive/30 bg-card p-3 text-body text-destructive"
        >
          {describeSignInProblem(problem)}
        </p>
      )}

      <Button type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  )
}
