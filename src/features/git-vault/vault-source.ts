import type { Gateway, GatewayRequest } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"
import type { CursorPage } from "@/lib/cursor-page"

type Schemas = components["schemas"]
export type VaultMirror = Schemas["VaultMirror"]
export type VaultSnapshot = Schemas["VaultSnapshot"]
export type VaultDrill = Schemas["VaultDrill"]
export type VaultOverview = Schemas["VaultOverview"]

export interface Turn {
  readonly cursor: string | null
  readonly signal: AbortSignal
}

/** The reads of Git Vault, all through the one gateway. No route changes it. */
export function vaultSource(gateway: Gateway) {
  async function read<Answer>(request: GatewayRequest): Promise<Answer> {
    const answer = await gateway.request<Answer>(request)
    // Every route here answers with a body, so none is a failure.
    if (answer === undefined) throw new Error("The answer was empty.")
    return answer
  }
  const page = <Item>(path: string, { cursor, signal }: Turn) =>
    read<CursorPage<Item>>({
      path,
      query: cursor === null ? {} : { cursor },
      signal,
    })
  const mirrorPath = (id: string) =>
    `/v1/vault/mirrors/${encodeURIComponent(id)}`

  return {
    overview: (signal: AbortSignal) =>
      read<VaultOverview>({ path: "/v1/vault/overview", signal }),
    mirrors: (turn: Turn) => page<VaultMirror>("/v1/vault/mirrors", turn),
    mirror: (id: string, signal: AbortSignal) =>
      read<VaultMirror>({ path: mirrorPath(id), signal }),
    snapshots: (id: string, turn: Turn) =>
      page<VaultSnapshot>(`${mirrorPath(id)}/snapshots`, turn),
    drills: (turn: Turn) => page<VaultDrill>("/v1/vault/drills", turn),
  }
}

export type VaultSource = ReturnType<typeof vaultSource>
