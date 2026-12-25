import { PlainLink } from "@/components/plain-link"
import { WrongNames } from "@/features/channel-digests/wrong-names"
import { uuidOf } from "@/lib/uuid"
import type { OperationSnapshot } from "./operation-state"
import { isDigestWork } from "./operation-work"

/** The digest that the operation made, or null. */
function resultOf({ results }: OperationSnapshot): string | null {
  const target = results?.find(
    ({ result_kind }) => result_kind === "channel_digest.result"
  )?.target
  return uuidOf(target?.replace(/^channel-digest-result:/, "") ?? null)
}

/** What the work of Channel Digests leaves, and the way back. */
export function DigestNote({
  operation,
}: {
  readonly operation: OperationSnapshot
}) {
  if (!isDigestWork(operation)) return null
  const { status, stage, errors } = operation
  const result = resultOf(operation)
  return (
    <>
      {status === "succeeded" && stage === "no_sources" ? (
        <p className="text-body">
          Your channels had no post in the last 24 hours, so there is no digest.
        </p>
      ) : null}
      {errors?.some(
        ({ code }) => code === "channel_digest.channels_not_found"
      ) ? (
        <WrongNames />
      ) : null}
      {result === null ? null : (
        <PlainLink to={`/digests/${result}`}>Read the digest</PlainLink>
      )}
      <PlainLink to="/digests">All channel digests</PlainLink>
    </>
  )
}
