import type { HttpApiError } from "@/api/gateway/errors"
import { describeFailure } from "./request-failure"

/**
 * One sentence for a failed read of the library. A `502` and a `503` mean that
 * the service behind Platform is at fault, not the request.
 */
export function describeLibraryFailure(
  failure: unknown,
  fallback: string
): string {
  const { status } = (failure ?? {}) as Partial<HttpApiError>
  return status === 502 || status === 503
    ? "The library does not answer now. Try again in a moment."
    : describeFailure(failure, fallback)
}
