import type { HttpApiError } from "@/api/gateway/errors"
import { waitText } from "./wait-text"

const FAILURES: Readonly<Record<string, string>> = {
  offline: "You are offline. Connect to the network and try again.",
  revoked: "Your session ended. Sign in again.",
  unauthenticated: "Your session ended. Sign in again.",
}

/**
 * One sentence for a failure. It reads the kind and the status only, and
 * never a request value.
 */
export function describeFailure(failure: unknown, fallback: string): string {
  const { kind, status, retryAfterSeconds } = (failure ??
    {}) as Partial<HttpApiError>
  if (status === 429)
    return `There were too many requests from your account. Try again in ${waitText(retryAfterSeconds)}.`
  if (status === 504)
    return `The server did not answer in time. ${fallback} Try again.`
  return FAILURES[kind ?? ""] ?? fallback
}
