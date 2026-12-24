import type { ApiError, HttpApiError } from "@/api/gateway/errors"
import { authenticatorFailure } from "@/auth/webauthn"
import type { AuthenticatorFailure } from "@/auth/webauthn"
import { describeFailure, isUnclear } from "@/lib/request-failure"

/** Why no passkey was added, and what the page offers for it. */
export interface AddingProblem {
  readonly text: string
  readonly about?: "name" | "old-sign-in"
}

const NAME_LIMIT = 120

export const nameProblem: AddingProblem = {
  text: `Give the passkey a name with 1 to ${NAME_LIMIT} characters.`,
  about: "name",
}

/** The limits of the server, which counts characters and not code units. */
export function isName(name: string): boolean {
  return name !== "" && [...name].length <= NAME_LIMIT
}

const STEPS_AFTER_A_LOSS =
  "If it is not there, remove it from your passkey manager and add it again."

const REFUSALS: Readonly<Record<string, AddingProblem>> = {
  "platform.auth.recent_sign_in_required": {
    text: "Your sign-in is too long ago. Sign out, sign in again, and add the passkey within ten minutes.",
    about: "old-sign-in",
  },
  "platform.passkey.limit_reached": {
    text: "You have ten passkeys, and there cannot be more. Remove one first.",
  },
}

const WRONG_ADDRESS =
  "Passkeys do not work at this address. Open the client at the address that is configured for it."

function refusalOf(failure: unknown): AddingProblem | undefined {
  const { code, kind } = (failure ?? {}) as Partial<HttpApiError>
  if (code !== undefined && Object.hasOwn(REFUSALS, code)) return REFUSALS[code]
  return kind === "forbidden" ? { text: WRONG_ADDRESS } : undefined
}

/** The server gave no options, so nothing was made anywhere. */
export function startProblem(failure: unknown): AddingProblem {
  return (
    refusalOf(failure) ?? {
      text: describeFailure(failure, "No passkey was made."),
    }
  )
}

/** The authenticator made the passkey, and the server did not confirm it. */
export function saveProblem(failure: unknown): AddingProblem {
  const refusal = refusalOf(failure)
  if (refusal !== undefined) return refusal
  if (isUnclear(failure))
    return {
      text: `No answer came from the server in time, so it is not known whether the passkey was added. Refresh the list. ${STEPS_AFTER_A_LOSS}`,
    }
  if ((failure as Partial<ApiError> | null)?.kind === "invalid")
    return {
      text: "The server did not accept the passkey. Remove it from your passkey manager and add it again.",
    }
  return { text: describeFailure(failure, "The passkey was not added.") }
}

const BROWSER_FAILURES: Readonly<Record<AuthenticatorFailure, string>> = {
  cancelled: "No passkey was made. Try again when you are ready.",
  exists: "This device or passkey manager has a passkey for you already.",
  "wrong-origin": WRONG_ADDRESS,
  unsuitable:
    "This device cannot hold a passkey that checks who you are. Use another one.",
  failed: "The browser could not make a passkey. Try again.",
}

export function browserProblem(cause: unknown): AddingProblem {
  return { text: BROWSER_FAILURES[authenticatorFailure(cause)] }
}
