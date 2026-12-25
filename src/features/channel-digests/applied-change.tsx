import { useEffect } from "react"
import { PlainLink } from "@/components/plain-link"
import {
  isTerminal,
  type OperationSnapshot,
} from "@/features/operations/operation-state"
import { useOperation } from "@/features/operations/use-operation"

export interface ChannelChange {
  readonly name: string
  readonly isOn: boolean
  readonly operation: string
}

function sentence(
  { name, isOn }: ChannelChange,
  snapshot: OperationSnapshot | null
): string {
  const state = isOn ? "on" : "off"
  if (snapshot === null || !isTerminal(snapshot.status))
    return `Waiting until @${name} is ${state}.`
  return snapshot.status === "succeeded" ? `@${name} is ${state}.` : ""
}

/** What became of a change. Only its operation says that it is done. */
export function AppliedChange({
  change,
  onEnd,
}: {
  readonly change: ChannelChange
  readonly onEnd: () => void
}) {
  const { snapshot } = useOperation(change.operation)
  const hasEnded = snapshot !== null && isTerminal(snapshot.status)
  useEffect(() => {
    if (hasEnded) onEnd()
  }, [hasEnded, onEnd])
  const hasFailed = hasEnded && snapshot.status !== "succeeded"

  return (
    <>
      <p className="text-body empty:hidden" role="status">
        {sentence(change, snapshot)}
      </p>
      {hasFailed ? (
        <>
          <p
            className="rounded-lg border border-destructive/30 bg-card p-3 text-body text-destructive"
            role="alert"
          >
            {[
              `@${change.name} did not change.`,
              ...(snapshot.errors ?? []).map(({ message }) => message),
            ].join(" ")}
          </p>
          <PlainLink to={`/operations/${change.operation}`}>
            Open the operation
          </PlainLink>
        </>
      ) : null}
    </>
  )
}
