import type { GatewayRequest } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"
import { gatewayOf, renderApp } from "@/test/app-harness"

/* The passkey routes as the pinned contract describes them. */
type PasskeySummary = components["schemas"]["PasskeySummary"]

export const LAPTOP = "018f0000-0000-7000-8000-00000000e101"
export const KEY = "018f0000-0000-7000-8000-00000000e102"

export const laptop: PasskeySummary = {
  passkey_id: LAPTOP,
  name: "Work laptop",
  created_at: "2026-12-20T09:00:00Z",
  last_used_at: "2026-12-23T09:00:00Z",
}
export const key: PasskeySummary = {
  passkey_id: KEY,
  name: "Security key",
  created_at: "2026-12-21T09:00:00Z",
  last_used_at: null,
}
export const options = { challenge: "synthetic" }

export type Answers = Readonly<
  Record<string, (request: GatewayRequest) => unknown>
>

/** A server with one passkey that takes one more. */
const server = (passkeys = [laptop]): Answers => ({
  "GET /v1/capabilities": () => ({
    capabilities: ["sessions.passkeys"],
    services: [],
  }),
  "GET /v1/passkeys": () => ({ passkeys }),
  "POST /v1/passkeys/registrations": () => ({
    public_key: options,
    expires_at: "2026-12-24T00:05:00Z",
  }),
  "POST /v1/passkeys": () => {
    passkeys = [...passkeys, key]
    return key
  },
  [`DELETE /v1/passkeys/${LAPTOP}`]: () => {
    passkeys = passkeys.filter(({ passkey_id }) => passkey_id !== LAPTOP)
  },
})

export const routeOf = (call: GatewayRequest) =>
  `${call.method ?? "GET"} ${call.path}`

/** Mount the application at `path`. The list records every request. */
export function renderPasskeys(
  answers: Answers = {},
  path = "/passkeys"
): GatewayRequest[] {
  localStorage.clear()
  window.history.replaceState(null, "", path)
  const calls: GatewayRequest[] = []
  const routes = { ...server(), ...answers }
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
