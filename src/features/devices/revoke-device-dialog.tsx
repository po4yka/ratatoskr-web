import type { RefObject } from "react"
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
import { When } from "@/features/sessions/site-session-group"
import { deviceName } from "./devices-source"
import type { useRevocation } from "./use-revocation"

function actionLabel(pending: boolean, problem: string | null): string {
  if (pending) return "Revoking…"
  return problem === null ? "Revoke the device" : "Try again"
}

/** The question before a revocation, open until the server has answered. */
export function RevokeDeviceDialog({
  revocation,
  outcomeRef,
}: {
  readonly revocation: ReturnType<typeof useRevocation>
  /** Takes the focus when the row that asked is gone. */
  readonly outcomeRef: RefObject<HTMLElement | null>
}) {
  const { device, open, pending, problem, confirm, cancel, hasGone } =
    revocation
  if (device === null) return null
  return (
    <AlertDialog onOpenChange={(next) => !next && cancel()} open={open}>
      <AlertDialogContent
        finalFocus={() => (hasGone() ? outcomeRef.current : true)}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{`Revoke ${deviceName(device)}?`}</AlertDialogTitle>
          <AlertDialogDescription>
            You paired it{" "}
            <When none="at an unknown time" value={device.created_at} />. The
            device is signed out at once and has no access to your archive any
            more. To use it again, pair it with a new code.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {problem === null ? null : (
          <p className="text-body text-destructive" role="alert">
            {problem}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>
            Keep the device
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={pending}
            onClick={() => void confirm()}
            variant="destructive"
          >
            {actionLabel(pending, problem)}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
