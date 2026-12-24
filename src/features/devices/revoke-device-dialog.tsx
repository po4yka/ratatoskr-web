import type { RefObject } from "react"
import { RemovalDialog } from "@/components/removal-dialog"
import { When } from "@/features/sessions/site-session-group"
import { deviceName } from "./devices-source"
import type { useRevocation } from "./use-revocation"

const LABELS = {
  keep: "Keep the device",
  remove: "Revoke the device",
  pending: "Revoking…",
}

/** The question before a revocation. */
export function RevokeDeviceDialog({
  revocation,
  outcomeRef,
}: {
  readonly revocation: ReturnType<typeof useRevocation>
  readonly outcomeRef: RefObject<HTMLElement | null>
}) {
  const { item: device } = revocation
  if (device === null) return null
  return (
    <RemovalDialog
      labels={LABELS}
      outcomeRef={outcomeRef}
      removal={revocation}
      title={`Revoke ${deviceName(device)}?`}
    >
      You paired it <When none="at an unknown time" value={device.created_at} />
      . The device is signed out at once and has no access to your archive any
      more. To use it again, pair it with a new code.
    </RemovalDialog>
  )
}
