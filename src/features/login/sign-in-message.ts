import type { SignInOutcome } from "@/auth/provider"

/** What the form shows after an attempt; `incomplete` never left the page. */
export type SignInProblem =
  Exclude<SignInOutcome, { status: "signed-in" }> | { status: "incomplete" }

const MESSAGES: Record<
  Exclude<SignInProblem["status"], "rate-limited">,
  string
> = {
  incomplete:
    "The code has 12 letters and digits. Copy the whole code from the message of the bot.",
  refused:
    "The code was not accepted. It can be wrong, used or older than five minutes. Send /login again to get a new one.",
  "not-configured":
    "Web sign-in is not set up in this deployment. Its operator has to configure the web address of Platform first.",
  "wrong-origin":
    "The server does not accept a sign-in from this address. Open the client at the address that is configured for it.",
  "cookie-refused":
    "The server accepted the code, but this browser did not keep the session cookie. Allow cookies for this address, then send /login again to get a new code.",
  unreachable:
    "Ratatoskr could not be reached, so it is not known whether the code was used. Check the connection and try again. If the code is not accepted then, send /login again.",
  failed:
    "The server could not finish the sign-in. Try the same code again in a moment.",
}

/** The server allows 20 attempts in a minute, for all users together. */
const DEFAULT_WAIT_SECONDS = 60

function waitText(seconds: number): string {
  if (seconds < 60) return `${seconds} seconds`
  const minutes = Math.ceil(seconds / 60)
  return minutes === 1 ? "a minute" : `${minutes} minutes`
}

export function describeSignInProblem(problem: SignInProblem): string {
  if (problem.status !== "rate-limited") return MESSAGES[problem.status]
  const wait = waitText(problem.retryAfterSeconds ?? DEFAULT_WAIT_SECONDS)
  return `There were too many sign-in attempts at this server. Try again in ${wait}.`
}

const CODE_LENGTH = 12

/**
 * Whether the text can be a code. Case, spaces and dashes do not matter, and
 * the server alone judges the characters. This only saves the attempts that
 * all users of the server share.
 */
export function isWholeCode(text: string): boolean {
  return text.replace(/[\s-]/g, "").length === CODE_LENGTH
}
