import type { GatewayRequest } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"
import { gatewayOf, renderApp } from "@/test/app-harness"

/*
 * The device routes as the pinned contract describes them: DeviceList,
 * CreatePairingCode and PairingCodeIssued of openapi/openapi.json.
 */
type DeviceSummary = components["schemas"]["DeviceSummary"]

export const LAPTOP = "018f0000-0000-7000-8000-00000000d001"
export const PHONE = "018f0000-0000-7000-8000-00000000d002"
export const OLD_PHONE = "018f0000-0000-7000-8000-00000000d003"
export const CODE = "synthetic-pairing-code-000000000000000000001"

const laptop: DeviceSummary = {
  device_id: LAPTOP,
  kind: "browser_extension",
  display_name: "Work laptop",
  created_at: "2026-12-20T09:00:00Z",
  last_seen_at: "2026-12-23T09:00:00Z",
}
const phone: DeviceSummary = {
  device_id: PHONE,
  kind: "mobile",
  display_name: null,
  created_at: "2026-12-19T09:00:00Z",
  last_seen_at: null,
}
export const oldPhone: DeviceSummary = {
  device_id: OLD_PHONE,
  kind: "mobile",
  display_name: "Old phone",
  created_at: "2026-01-19T09:00:00Z",
  last_seen_at: null,
}
export const devices = [laptop, phone]

export type Answers = Readonly<
  Record<string, (request: GatewayRequest) => unknown>
>

/** The routes, by `"<METHOD> <path>"`. A test replaces the ones it is about. */
const defaults: Answers = {
  "GET /v1/capabilities": () => ({ capabilities: [], services: [] }),
  "GET /v1/devices": () => ({ devices, next_cursor: null }),
  "POST /v1/devices/pairing-codes": () => ({
    code: CODE,
    expires_at: "2026-12-24T00:10:00Z",
  }),
  [`DELETE /v1/devices/${LAPTOP}`]: () => undefined,
}

export const routeOf = (call: GatewayRequest) =>
  `${call.method ?? "GET"} ${call.path}`

/** Mount the application at `/devices`. The list records every request. */
export function renderDevices(answers: Answers = {}): GatewayRequest[] {
  localStorage.clear()
  sessionStorage.clear()
  window.history.replaceState(null, "", "/devices")
  const calls: GatewayRequest[] = []
  const routes = { ...defaults, ...answers }
  renderApp({
    gateway: gatewayOf(async (request) => {
      calls.push(request)
      const answer = routes[routeOf(request)]
      if (answer === undefined) throw { kind: "not-found", status: 404 }
      return answer(request)
    }),
  })
  return calls
}

/** Throws what the gateway throws for a failure of this kind. */
export function failing(failure: object): () => never {
  return () => {
    throw failure
  }
}
