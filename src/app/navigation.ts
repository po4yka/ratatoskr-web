import type { FeatureGate } from "@/capabilities/gating"

/** The menus of the navigation, in display order after the links. */
export const NAV_GROUPS = [
  { id: "sources", label: "Sources" },
  { id: "operations", label: "Operations" },
] as const

/**
 * One primary-navigation destination. A feature that needs something this
 * deployment may not have declares it here, once, beside its label and
 * address — the shell renders entries through the gate, never by hand.
 */
export interface NavEntry extends FeatureGate {
  /** Stable identity for keys and tests. */
  readonly id: string
  readonly label: string
  readonly path: string
  /** The menu that holds the entry. Without one it is a link of its own. */
  readonly group?: (typeof NAV_GROUPS)[number]["id"]
}

/** The page of the passkeys. The account menu links to it, not the navigation. */
export const PASSKEYS_ENTRY: NavEntry = {
  id: "passkeys",
  label: "Passkeys",
  path: "/passkeys",
  requires: "sessions.passkeys",
}

/**
 * The primary navigation in display order. Every currently shipped surface
 * enters only with its route and the matching fixture or generated contract
 * vocabulary, so a navigation item cannot invent a capability on its own.
 */
export const NAV_ENTRIES: readonly NavEntry[] = [
  { id: "search", label: "Search", path: "/", requires: "library.search" },
  { id: "ask", label: "Ask", path: "/ask", requires: "library.ask" },
  {
    id: "capture",
    label: "Capture",
    path: "/capture",
    requires: "content.submit",
  },
  // Their routes have no name of their own: they need the same service.
  {
    id: "collections",
    label: "Collections",
    path: "/collections",
    requires: "library.search",
  },
  { id: "tags", label: "Tags", path: "/tags", requires: "library.search" },
  {
    id: "github",
    label: "GitHub",
    path: "/github",
    group: "sources",
    service: "github",
  },
  {
    id: "vault",
    label: "Git Vault",
    path: "/vault",
    group: "sources",
    service: "vault",
  },
  {
    id: "notes",
    label: "Notes",
    path: "/notes",
    group: "sources",
    requires: "notes.vaults",
  },
  {
    id: "sites",
    label: "Sites",
    path: "/sites",
    group: "sources",
    requires: "sites.manage",
  },
  { id: "x", label: "X", path: "/social/x", group: "sources", service: "x" },
  {
    id: "instagram",
    label: "Instagram",
    path: "/social/instagram",
    group: "sources",
    service: "instagram",
  },
  {
    id: "threads",
    label: "Threads",
    path: "/social/threads",
    group: "sources",
    service: "threads",
  },
  {
    id: "digests",
    label: "Channel digests",
    path: "/digests",
    group: "sources",
    requires: "channel_digests.manage",
  },
  {
    id: "feeds",
    label: "Feeds",
    path: "/feeds",
    group: "sources",
    requires: "feeds.manage",
  },
  {
    id: "chatgpt-archive",
    label: "ChatGPT Archive",
    path: "/archives/chatgpt",
    group: "sources",
    service: "chatgpt",
  },
  {
    id: "claude-archive",
    label: "Claude Archive",
    path: "/archives/claude",
    group: "sources",
    service: "claude",
  },
  {
    id: "connections",
    label: "Connections",
    path: "/connections",
    group: "sources",
    service: "github",
  },
  {
    id: "ops",
    label: "Operations",
    path: "/ops",
    group: "operations",
    requires: "platform.operations.inspect",
  },
  {
    id: "ops-schedules",
    label: "Schedules",
    path: "/ops/schedules",
    group: "operations",
    requires: "platform.schedules.inspect",
  },
  {
    id: "ops-audit",
    label: "Audit",
    path: "/ops/audit",
    group: "operations",
    requires: "platform.audit.inspect",
  },
  {
    id: "ops-model-usage",
    label: "Model costs",
    path: "/ops/model-usage",
    group: "operations",
    requires: "platform.model_usage.inspect",
  },
]
