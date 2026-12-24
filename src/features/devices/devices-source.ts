import type { Gateway } from "@/api/gateway/client"
import type { HttpApiError } from "@/api/gateway/errors"
import type { components } from "@/api/generated/schema"
import { waitText } from "@/lib/wait-text"

export type DeviceSummary = components["schemas"]["DeviceSummary"]
export type PairingCodeIssued = components["schemas"]["PairingCodeIssued"]
type DeviceList = components["schemas"]["DeviceList"]
type CreatePairingCode = components["schemas"]["CreatePairingCode"]

/** The device calls, all through the one gateway. */
export function devicesSource(gateway: Gateway) {
  return {
    async page(cursor: string | null): Promise<DeviceList> {
      const answer = await gateway.request<DeviceList>({
        path: "/v1/devices",
        query: cursor === null ? undefined : { cursor },
      })
      return answer ?? { devices: [], next_cursor: null }
    },
    async revoke(deviceId: string): Promise<void> {
      await gateway.request({
        path: `/v1/devices/${encodeURIComponent(deviceId)}`,
        method: "DELETE",
      })
    },
    createCode(kind: string): Promise<PairingCodeIssued | undefined> {
      const body: CreatePairingCode = { expected_kind: kind }
      return gateway.request<PairingCodeIssued>({
        path: "/v1/devices/pairing-codes",
        method: "POST",
        body,
      })
    },
  }
}

export type DevicesSource = ReturnType<typeof devicesSource>

const KIND_NAMES: Readonly<Record<string, string>> = {
  browser_extension: "Browser extension",
  mobile: "Mobile app",
  export_agent: "Export agent",
  obsidian_plugin: "Obsidian plugin",
  site_deployer: "Site deployment",
}

/** The name of a device kind. A kind that is new here stays as it is sent. */
export function kindName(kind: string): string {
  return Object.hasOwn(KIND_NAMES, kind) ? KIND_NAMES[kind] : kind
}

/** What the user knows the device by. */
export function deviceName(device: DeviceSummary): string {
  return (
    device.display_name?.trim() || `${kindName(device.kind)} without a name`
  )
}

const FAILURES: Readonly<Record<string, string>> = {
  offline: "You are offline. Connect to the network and try again.",
  revoked: "Your session ended. Sign in again.",
  unauthenticated: "Your session ended. Sign in again.",
}

/**
 * One sentence for a failure. It reads the kind and the status only, and
 * never a request value.
 */
export function describeFailure(failure: unknown, fallback: string): string {
  const { kind, status, retryAfterSeconds } = (failure ??
    {}) as Partial<HttpApiError>
  if (status === 429)
    return `There were too many requests from your account. Try again in ${waitText(retryAfterSeconds)}.`
  if (status === 504)
    return `The server did not answer in time. ${fallback} Try again.`
  return FAILURES[kind ?? ""] ?? fallback
}

export function isNotFound(failure: unknown): boolean {
  return (failure as Partial<HttpApiError> | null)?.kind === "not-found"
}
