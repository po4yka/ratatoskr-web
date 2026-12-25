import type { ApiError, HttpApiError } from "@/api/gateway/errors"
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

/**
 * Whether a write can have been done all the same: no answer came, or one that
 * says only that the server did not finish in time or at all.
 */
export function isUnclear(failure: unknown): boolean {
  if ((failure as Partial<ApiError> | null)?.kind === "revoked") return false
  const { status } = (failure ?? {}) as Partial<HttpApiError>
  return status === undefined || status >= 500
}

/**
 * One sentence for a failed write. `refused` is for an answer that rules the
 * change out, and `unknown` for one that leaves it open.
 */
export function describeWriteFailure(
  failure: unknown,
  { refused, unknown }: { readonly refused: string; readonly unknown: string }
): string {
  if (isUnclear(failure))
    return `No answer came from the server in time, so it is not known whether ${unknown}.`
  return describeFailure(failure, refused)
}

const kindOf = (failure: unknown) => (failure as Partial<ApiError> | null)?.kind

/** The server has no such record, or none that this user may see. */
export const isNotFound = (failure: unknown) => kindOf(failure) === "not-found"

/** The server refused a value of the request, for example an old cursor. */
export const isInvalid = (failure: unknown) => kindOf(failure) === "invalid"
