import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { describeFailure } from "@/lib/request-failure"
import type { DevicesSource, DeviceSummary } from "./devices-source"

interface Loaded {
  readonly devices: readonly DeviceSummary[]
  readonly next: string | null
}

/**
 * The device list of the page. `loaded` is null until the first page came, and
 * a later failure leaves it as it is.
 */
export function useDevices(source: DevicesSource) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [pending, setPending] = useState(true)
  // A page that was asked for before a revocation still holds the device.
  const [revoked, setRevoked] = useState<ReadonlySet<string>>(new Set())
  const newest = useRef(0)

  /** Read the page at `cursor` behind the devices `before` it. */
  const read = useCallback(
    (cursor: string | null, before: readonly DeviceSummary[]) => {
      const turn = ++newest.current
      const isNewest = () => turn === newest.current
      return source.page(cursor).then(
        (page) => {
          if (!isNewest()) return false
          setLoaded({
            devices: [...before, ...page.devices],
            next: page.next_cursor ?? null,
          })
          setProblem(null)
          setPending(false)
          return true
        },
        (failure: unknown) => {
          if (!isNewest()) return false
          setProblem(describeFailure(failure, "The devices could not load."))
          setPending(false)
          return false
        }
      )
    },
    [source]
  )

  useEffect(() => {
    void read(null, [])
    return () => {
      newest.current += 1
    }
  }, [read])

  const devices = useMemo(
    () =>
      loaded?.devices.filter((device) => !revoked.has(device.device_id)) ??
      null,
    [loaded, revoked]
  )

  function start(cursor: string | null, before: readonly DeviceSummary[]) {
    setPending(true)
    return read(cursor, before)
  }

  return {
    devices,
    problem,
    pending,
    hasMore: loaded !== null && loaded.next !== null,
    /** Read the list from the start. Answers whether it is current now. */
    refresh: () => start(null, []),
    more: () => start(loaded?.next ?? null, loaded?.devices ?? []),
    remove: (deviceId: string) =>
      setRevoked((current) => new Set(current).add(deviceId)),
  }
}
