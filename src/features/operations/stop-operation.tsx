import { useRef, useState } from "react"
import type { Gateway } from "@/api/gateway/client"
import type { HttpApiError } from "@/api/gateway/errors"
import { RemovalDialog } from "@/components/removal-dialog"
import { Button } from "@/components/ui/button"
import { describeWriteFailure } from "@/lib/request-failure"
import { useRemoval } from "@/lib/use-removal"
import { workOf } from "./operation-work"
import { hasAskedToStop, rememberStop } from "./stop-request"
import { isTerminal, type OperationSnapshot } from "./operation-state"

const describeFor =
  ({ tooLate, unknown }: ReturnType<typeof workOf>) =>
  (failure: unknown): string => {
    const { status } = (failure ?? {}) as Partial<HttpApiError>
    return status === 409
      ? tooLate
      : describeWriteFailure(failure, {
          refused: "The server did not take the request to stop.",
          unknown,
        })
  }

/**
 * Asks the server to stop the work. The answer is the state of the operation,
 * and only the service that does the work ends it.
 */
export function StopOperation({
  gateway,
  operation,
  onAnswer,
}: {
  readonly gateway: Gateway
  readonly operation: OperationSnapshot
  readonly onAnswer: (operation: OperationSnapshot) => void
}) {
  const work = workOf(operation)
  const outcome = useRef<HTMLParagraphElement>(null)
  const [asked, setAsked] = useState(() =>
    hasAskedToStop(operation.operation_id)
  )
  const stop = useRemoval<string>({
    async remove(id) {
      const answer = await gateway.request<OperationSnapshot>({
        path: `/v1/operations/${encodeURIComponent(id)}/cancel`,
        method: "POST",
      })
      if (answer !== undefined) onAnswer(answer)
      return ""
    },
    onGone(id) {
      rememberStop(id)
      setAsked(true)
    },
    describe: describeFor(work),
  })
  const runs = !isTerminal(operation.status)

  return (
    <>
      <p
        className="text-body outline-none empty:hidden"
        ref={outcome}
        role="status"
        tabIndex={-1}
      >
        {asked && runs
          ? "You asked to stop it. It still runs until the service confirms the stop."
          : null}
      </p>
      {runs && operation.cancellable && !asked ? (
        <Button
          className="self-start"
          onClick={() => stop.ask(operation.operation_id)}
          variant="outline"
        >
          Stop…
        </Button>
      ) : null}
      <RemovalDialog
        labels={{
          keep: "Let it run",
          remove: work.confirm,
          pending: "Asking the server…",
        }}
        outcomeRef={outcome}
        removal={stop}
        title={work.question}
      >
        {work.consequence}
      </RemovalDialog>
    </>
  )
}
