import { Button } from "@/components/ui/button"
import { When } from "@/features/sessions/site-session-group"
import { deviceName, kindName, type DeviceSummary } from "./devices-source"
import type { useDevices } from "./use-devices"

interface DeviceActions {
  readonly onRevoke: (device: DeviceSummary) => void
}

function DeviceRow({
  device,
  onRevoke,
}: DeviceActions & { readonly device: DeviceSummary }) {
  const name = deviceName(device)
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-body font-medium break-words">{name}</p>
        <p className="text-body text-muted-foreground">
          {kindName(device.kind)}. Paired{" "}
          <When none="at an unknown time" value={device.created_at} />. Last
          use: <When none="not yet" value={device.last_seen_at} />.
        </p>
      </div>
      <Button
        aria-label={`Revoke ${name}`}
        onClick={() => onRevoke(device)}
        variant="outline"
      >
        Revoke
      </Button>
    </li>
  )
}

function Rows({
  devices,
  onRevoke,
}: DeviceActions & { readonly devices: readonly DeviceSummary[] }) {
  if (devices.length === 0)
    return <p className="text-body">No device is paired.</p>
  return (
    <ul aria-label="Paired devices" className="flex flex-col gap-2">
      {devices.map((device) => (
        <DeviceRow device={device} key={device.device_id} onRevoke={onRevoke} />
      ))}
    </ul>
  )
}

type List = ReturnType<typeof useDevices>

function ListActions({
  list: { devices, problem, pending, hasMore, more },
  onRefresh,
}: {
  readonly list: List
  readonly onRefresh: () => void
}) {
  const hasFailed = devices === null && problem !== null
  return (
    <div className="flex flex-wrap gap-2">
      {hasMore ? (
        <Button
          disabled={pending}
          onClick={() => void more()}
          variant="outline"
        >
          Load more devices
        </Button>
      ) : null}
      <Button disabled={pending} onClick={onRefresh} variant="outline">
        {hasFailed ? "Try again" : "Refresh the list"}
      </Button>
    </div>
  )
}

/** The paired devices, and what the page says about loading them. */
export function DeviceList({
  list,
  onRefresh,
  onRevoke,
}: DeviceActions & {
  readonly list: List
  readonly onRefresh: () => void
}) {
  const { devices, problem, pending, hasMore } = list
  // Only the last page can tell that there is none.
  const isKnown = devices !== null && (devices.length > 0 || !hasMore)
  return (
    <section aria-labelledby="paired-devices" className="flex flex-col gap-3">
      <h2 className="text-heading-sm font-semibold" id="paired-devices">
        Paired devices
      </h2>
      {isKnown ? <Rows devices={devices} onRevoke={onRevoke} /> : null}
      {pending ? <p role="status">Loading the devices</p> : null}
      {problem === null ? null : (
        <p
          className="rounded-lg border border-destructive/30 bg-card p-3 text-body text-destructive"
          role="alert"
        >
          {problem}
        </p>
      )}
      <ListActions list={list} onRefresh={onRefresh} />
    </section>
  )
}
