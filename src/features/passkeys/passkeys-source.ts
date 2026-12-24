import type { Gateway } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"

export type PasskeySummary = components["schemas"]["PasskeySummary"]
type PasskeyList = components["schemas"]["PasskeyList"]
type Started = components["schemas"]["PasskeyRegistrationStarted"]
type AddPasskey = components["schemas"]["AddPasskey"]

/** The passkey calls of a session, all through the one gateway. */
export function passkeysSource(gateway: Gateway) {
  return {
    async list(): Promise<readonly PasskeySummary[]> {
      const answer = await gateway.request<PasskeyList>({
        path: "/v1/passkeys",
      })
      return answer?.passkeys ?? []
    },
    start(): Promise<Started | undefined> {
      return gateway.request<Started>({
        path: "/v1/passkeys/registrations",
        method: "POST",
      })
    },
    add(body: AddPasskey): Promise<PasskeySummary | undefined> {
      return gateway.request<PasskeySummary>({
        path: "/v1/passkeys",
        method: "POST",
        body,
      })
    },
    async remove(passkeyId: string): Promise<void> {
      await gateway.request({
        path: `/v1/passkeys/${encodeURIComponent(passkeyId)}`,
        method: "DELETE",
      })
    },
  }
}

export type PasskeysSource = ReturnType<typeof passkeysSource>
