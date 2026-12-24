import type { HttpApiError } from "@/api/gateway/errors"
import { describeWriteFailure } from "@/lib/request-failure"
import { useRemoval } from "@/lib/use-removal"
import {
  deviceName,
  type DevicesSource,
  type DeviceSummary,
} from "./devices-source"

const isNotFound = (failure: unknown) =>
  (failure as Partial<HttpApiError> | null)?.kind === "not-found"

/** The revocation of one device. */
export function useRevocation(
  source: DevicesSource,
  onGone: (device: DeviceSummary, outcome: string) => void
) {
  return useRemoval<DeviceSummary>({
    async remove(device) {
      const name = deviceName(device)
      try {
        await source.revoke(device.device_id)
        return `${name} is revoked.`
      } catch (failure) {
        if (!isNotFound(failure)) throw failure
        return `The server does not know ${name} any more. It has no access.`
      }
    },
    onGone,
    describe: (failure) =>
      `${describeWriteFailure(failure, {
        refused: "The device was not revoked.",
        unknown: "the device was revoked",
      })} The device may still have access.`,
  })
}
