import type { ReactNode, RefObject } from "react"
import type { Change } from "./use-change"

/** What came of the last change. The region stands before its text comes. */
export function ChangeOutcome({
  change: { outcome, problem },
  focusRef,
  children,
}: {
  readonly change: Change
  readonly focusRef?: RefObject<HTMLParagraphElement | null>
  /** What follows a success, such as a link. */
  readonly children?: ReactNode
}) {
  return (
    <>
      <p
        className="text-body outline-none empty:hidden"
        ref={focusRef}
        role="status"
        tabIndex={-1}
      >
        {outcome}
        {outcome === null ? null : children}
      </p>
      {problem === null ? null : (
        <p
          className="rounded-lg border border-destructive/30 bg-card p-3 text-body text-destructive"
          role="alert"
        >
          {problem}
        </p>
      )}
    </>
  )
}
