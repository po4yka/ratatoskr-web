import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"

/** A failure with the way to try again. */
export function Problem({
  children,
  onRetry,
}: {
  readonly children: ReactNode
  readonly onRetry: () => void
}) {
  return (
    <div
      className="flex flex-col items-start gap-4 rounded-xl border border-destructive/30 bg-card p-5"
      role="alert"
    >
      <p className="text-body text-destructive">{children}</p>
      <Button onClick={onRetry} variant="outline">
        Try again
      </Button>
    </div>
  )
}
