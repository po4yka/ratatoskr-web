import { useRef, useState } from "react"
import {
  describeFailure,
  deviceName,
  isNotFound,
  type DevicesSource,
  type DeviceSummary,
} from "./devices-source"

/**
 * The revocation of one device: the question, the request and its answer.
 * `onGone` hears only of a device that has no access any more.
 */
export function useRevocation(
  source: DevicesSource,
  onGone: (deviceId: string, outcome: string) => void
) {
  const [device, setDevice] = useState<DeviceSummary | null>(null)
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const gone = useRef(false)

  /** The sentence of a revocation that stands. Throws when none is certain. */
  async function revoke(target: DeviceSummary): Promise<string> {
    const name = deviceName(target)
    try {
      await source.revoke(target.device_id)
      return `${name} is revoked.`
    } catch (failure) {
      if (!isNotFound(failure)) throw failure
      return `The server does not know ${name} any more. It has no access.`
    }
  }

  async function confirm() {
    if (device === null || pending) return
    setPending(true)
    setProblem(null)
    try {
      onGone(device.device_id, await revoke(device))
      gone.current = true
      setOpen(false)
    } catch (failure) {
      const reason = describeFailure(failure, "The device was not revoked.")
      setProblem(`${reason} The device may still have access.`)
    } finally {
      setPending(false)
    }
  }

  return {
    device,
    open,
    pending,
    problem,
    confirm,
    /** Whether the row that opened the question is gone with its device. */
    hasGone: () => gone.current,
    ask(target: DeviceSummary) {
      gone.current = false
      setProblem(null)
      setDevice(target)
      setOpen(true)
    },
    cancel() {
      // The answer decides whether the device has access: it has to be seen.
      if (!pending) setOpen(false)
    },
  }
}
