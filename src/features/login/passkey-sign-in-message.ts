import type { PasskeySignInOutcome } from "@/auth/provider"
import { waitText } from "@/lib/wait-text"

export type PasskeyProblem = Exclude<
  PasskeySignInOutcome,
  { status: "signed-in" }
>

const MESSAGES: Record<
  Exclude<PasskeyProblem["status"], "rate-limited">,
  string
> = {
  cancelled:
    "No passkey was used. Try again, or sign in with a code from the bot.",
  refused:
    "The server did not accept this passkey. It can be removed, or the request was too old. Try again, or sign in with a code from the bot.",
  "not-configured":
    "Passkeys are not set up in this deployment. Sign in with a code from the bot.",
  "wrong-origin":
    "Passkeys do not work at this address. Open the client at the address that is configured for it.",
  "cookie-refused":
    "The server accepted the passkey, but this browser did not keep the session cookie. Allow cookies for this address and try again.",
  unreachable:
    "Ratatoskr could not be reached. Check the connection and try again.",
  failed:
    "The browser or the server could not finish the sign-in. Try again, or sign in with a code from the bot.",
}

export function describePasskeyProblem(problem: PasskeyProblem): string {
  if (problem.status !== "rate-limited") return MESSAGES[problem.status]
  const wait = waitText(problem.retryAfterSeconds)
  return `There were too many sign-in attempts at this server. Try again in ${wait}.`
}
