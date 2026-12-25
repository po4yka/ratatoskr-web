import type { HttpApiError } from "@/api/gateway/errors"
import { describeFailure } from "./request-failure"

/**
 * One sentence for a failed read of a service behind Platform. A `502` and a
 * `503` mean that the service is at fault, not the request.
 */
export function describeServiceFailure(
  failure: unknown,
  { service, fallback }: { readonly service: string; readonly fallback: string }
): string {
  const { status } = (failure ?? {}) as Partial<HttpApiError>
  return status === 502 || status === 503
    ? `${service} does not answer now. Try again in a moment.`
    : describeFailure(failure, fallback)
}
