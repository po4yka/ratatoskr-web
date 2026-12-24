import { useMemo, useRef, useState } from "react"
import { useGateway } from "@/api/gateway/context"
import { DeviceList } from "./device-list"
import { devicesSource } from "./devices-source"
import { PairingSection } from "./pairing-section"
import { RevokeDeviceDialog } from "./revoke-device-dialog"
import { useDevices } from "./use-devices"
import { useRevocation } from "./use-revocation"

/** `/devices`: pair a client with a code, and revoke a paired one. */
export default function DevicesPage() {
  const gateway = useGateway()
  const source = useMemo(() => devicesSource(gateway), [gateway])
  const list = useDevices(source)
  const [outcome, setOutcome] = useState<string | null>(null)
  const outcomeRef = useRef<HTMLParagraphElement>(null)
  const revocation = useRevocation(source, (device, text) => {
    list.remove(device.device_id)
    setOutcome(text)
  })

  async function refresh() {
    setOutcome(null)
    if (await list.refresh()) setOutcome("The list is up to date.")
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-heading font-semibold">Devices</h1>
      <PairingSection source={source} />
      <DeviceList
        list={list}
        onRefresh={() => void refresh()}
        onRevoke={revocation.ask}
      />
      <p
        className="text-body outline-none"
        ref={outcomeRef}
        role="status"
        tabIndex={-1}
      >
        {outcome}
      </p>
      <RevokeDeviceDialog outcomeRef={outcomeRef} revocation={revocation} />
    </section>
  )
}
