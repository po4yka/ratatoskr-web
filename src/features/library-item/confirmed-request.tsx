import { useRef, type ComponentProps, type ReactNode } from "react"
import { useNavigate } from "react-router"
import { useGateway } from "@/api/gateway/context"
import { RemovalDialog } from "@/components/removal-dialog"
import { Button } from "@/components/ui/button"
import { isNotFound } from "@/lib/request-failure"
import { describeServiceWrite } from "@/lib/service-failure"
import { useRemoval } from "@/lib/use-removal"
import { requestOf, send, type ItemRequest } from "./item-requests"

/**
 * A button with its question. After a yes the page of the operation shows how
 * the work goes, because only the server knows its end.
 */
export function ConfirmedRequest({
  button,
  title,
  labels,
  request,
  failure: { refused, unknown },
  from,
  variant,
  children,
}: {
  readonly button: string
  readonly title: string
  readonly labels: ComponentProps<typeof RemovalDialog>["labels"]
  readonly request: Omit<ItemRequest, "key">
  readonly failure: { readonly refused: string; readonly unknown: string }
  /** The item that the page of the operation leads back to. */
  readonly from?: string
  readonly variant: "default" | "destructive"
  /** The consequence. */
  readonly children: ReactNode
}) {
  const gateway = useGateway()
  const navigate = useNavigate()
  const nothing = useRef<HTMLElement>(null)
  const question = useRemoval<ItemRequest>({
    remove: (confirmed) => send(gateway, confirmed),
    onGone: (_, operation) =>
      void navigate(
        `/operations/${encodeURIComponent(operation)}${from === undefined ? "" : `?item=${encodeURIComponent(from)}`}`
      ),
    describe: (failure) =>
      isNotFound(failure)
        ? "The library does not have this item any more."
        : describeServiceWrite(failure, {
            service: "The library",
            refused,
            unknown,
          }),
  })
  return (
    <>
      <Button
        onClick={() => question.ask(requestOf(request.method, request.path))}
        variant={variant === "destructive" ? "destructive" : "outline"}
      >
        {button}
      </Button>
      <RemovalDialog
        labels={labels}
        outcomeRef={nothing}
        removal={question}
        title={title}
        variant={variant}
      >
        {children}
      </RemovalDialog>
    </>
  )
}
