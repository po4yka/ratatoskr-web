import type { components } from "@/api/generated/schema"
import { renderLibrary, type Answers } from "./library-fixtures"
import drillsExample from "./platform-examples/vault/drills.json"
import mirrorExample from "./platform-examples/vault/mirror.json"
import mirrorsExample from "./platform-examples/vault/mirrors.json"
import overviewExample from "./platform-examples/vault/overview.json"
import snapshotsExample from "./platform-examples/vault/snapshots.json"

type Schemas = components["schemas"]

// The answers that Platform keeps as examples of the service.
export const mirror: Schemas["VaultMirror"] = mirrorExample
export const mirrors: Schemas["VaultMirrorPage"] = mirrorsExample
export const snapshots: Schemas["VaultSnapshotPage"] = snapshotsExample
export const drills: Schemas["VaultDrillPage"] = drillsExample
export const overview: Schemas["VaultOverview"] = overviewExample

const MIRROR = `/v1/vault/mirrors/${mirror.mirror_id}`
export const vault = {
  mirrors: "GET /v1/vault/mirrors",
  mirror: `GET ${MIRROR}`,
  snapshots: `GET ${MIRROR}/snapshots`,
  drills: "GET /v1/vault/drills",
  overview: "GET /v1/vault/overview",
}

/** Mount the application in a deployment that has Git Vault. */
export const renderVault = (path: string, answers: Answers = {}) =>
  renderLibrary(path, {
    // Vault has no capability document, so its section stays stale.
    "GET /v1/capabilities": () => ({
      capabilities: ["library.search"],
      services: [{ service: "vault", document: null, stale: true }],
    }),
    [vault.mirrors]: () => mirrors,
    [vault.mirror]: () => mirror,
    [vault.snapshots]: () => snapshots,
    [vault.drills]: () => drills,
    [vault.overview]: () => overview,
    ...answers,
  })
