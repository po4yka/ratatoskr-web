import type { useChange } from "./use-change"

/** What stands beside a control while its change is sent, or after it failed. */
export function ChangeState({
  change: { pending, problem },
}: {
  readonly change: ReturnType<typeof useChange>
}) {
  return (
    <>
      {pending ? <p role="status">Sending the change</p> : null}
      {problem === null ? null : (
        <p className="text-body text-destructive" role="alert">
          {problem}
        </p>
      )}
    </>
  )
}
