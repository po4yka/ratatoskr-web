import { useState } from "react"
import { useAuth } from "@/auth/auth-context"
import type { SignOutOutcome } from "@/auth/provider"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

type Unconfirmed = Exclude<SignOutOutcome["status"], "signed-out">

/**
 * No script can remove the cookie, so without an answer of the server the
 * session may well stand, and the text has to say so.
 */
const PROBLEMS: Record<Unconfirmed, string> = {
  unreachable:
    "Ratatoskr could not be reached, so the sign-out is not confirmed. You may still be signed in.",
  failed:
    "The server did not end the session. You may still be signed in. Try again in a moment.",
}

function actionLabel(pending: boolean, problem: Unconfirmed | null): string {
  if (pending) return "Signing out…"
  return problem === null ? "Sign out" : "Try again"
}

/** The confirmation of a sign-out, open until the server has confirmed it. */
export function SignOutDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { signOut } = useAuth()
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<Unconfirmed | null>(null)

  async function confirm() {
    setPending(true)
    setProblem(null)
    const { status } = await signOut()
    setPending(false)
    if (status !== "signed-out") setProblem(status)
  }

  function change(next: boolean) {
    // The answer decides whether the user is signed out, so it has to be seen.
    if (pending) return
    if (!next) setProblem(null)
    onOpenChange(next)
  }

  return (
    <AlertDialog open={open} onOpenChange={change}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Sign out of Ratatoskr?</AlertDialogTitle>
          <AlertDialogDescription>
            This ends this session at the server and signs out every tab of this
            browser. Your other devices stay signed in.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {problem !== null && (
          <p role="alert" className="text-body text-destructive">
            {PROBLEMS[problem]}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>
            Stay signed in
          </AlertDialogCancel>
          <AlertDialogAction disabled={pending} onClick={() => void confirm()}>
            {actionLabel(pending, problem)}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
