import type { ReactNode, RefObject } from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import type { useRemoval } from "@/lib/use-removal"

/** The words of the two answers, and of the one that is on its way. */
interface Labels {
  readonly keep: string
  readonly remove: string
  readonly pending: string
}

function actionLabel(
  labels: Labels,
  { pending, problem }: { pending: boolean; problem: string | null }
): string {
  if (pending) return labels.pending
  return problem === null ? labels.remove : "Try again"
}

/** The question before a removal, open until the server has answered. */
export function RemovalDialog<Item>({
  removal,
  title,
  labels,
  outcomeRef,
  children,
}: {
  readonly removal: ReturnType<typeof useRemoval<Item>>
  readonly title: string
  readonly labels: Labels
  /** Takes the focus when the row that asked is gone. */
  readonly outcomeRef: RefObject<HTMLElement | null>
  /** The consequence. */
  readonly children: ReactNode
}) {
  const { open, pending, problem, confirm, cancel, hasGone } = removal
  return (
    <AlertDialog onOpenChange={(next) => !next && cancel()} open={open}>
      <AlertDialogContent
        finalFocus={() => (hasGone() ? outcomeRef.current : true)}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{children}</AlertDialogDescription>
        </AlertDialogHeader>
        {problem === null ? null : (
          <p className="text-body text-destructive" role="alert">
            {problem}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>
            {labels.keep}
          </AlertDialogCancel>
          <AlertDialogAction
            // The tint of the variant leaves the text at 3.8:1.
            className="border-destructive/30 bg-card hover:border-destructive hover:bg-card dark:bg-card dark:hover:bg-card"
            disabled={pending}
            onClick={() => void confirm()}
            variant="destructive"
          >
            {actionLabel(labels, removal)}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
