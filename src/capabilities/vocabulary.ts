/**
 * The capability names this client knows, and the whole set of them.
 *
 * Platform's vocabulary is closed on the server; this union closes it on the
 * client too. A registry entry may only require a name drawn from here, so a
 * misspelled or not-yet-existing requirement is a compile error rather than a
 * feature that silently disappears.
 *
 * Per the pinned contract, a name in the document that this client has never
 * heard of names a feature this client does not implement: it gates nothing
 * and nothing here needs to change when Platform grows the set. When this
 * client gains a gated feature, its capability joins this one union.
 *
 * `ai.archive.chatgpt` and `social.x` are names of the fixture views.
 * Platform never sends them, so no deployment shows these views. Each goes when
 * its view gets real routes and names its service in `ServiceName` instead.
 *
 * `notes.vaults` gates the Obsidian vault routes of workspace spec
 * notes-vault-connections. The pinned contract does not list it yet, and
 * Platform must publish it before the notes route is available.
 *
 * `sites.manage` gates the site registry, the manifest approval, the
 * publication editor, the release history and the consent page of a site
 * sign-in (workspace specs site-publications and
 * site-owner-session). Platform reports it to the owner where
 * Edge routes the sites service (Platform 943bc91,
 * crates/core/src/capability.rs).
 *
 * `library.search` gates the search and the reader: the routes of one analysis
 * have no name of their own and need the same service. `library.read_state`
 * gates the control that marks an analysis as read.
 *
 * `sessions.passkeys` gates the page that adds and removes passkeys. The
 * sign-in page cannot read it, because there is no session yet.
 *
 * `social_exports.instagram` and `social_exports.threads` gate the import of a
 * data export on the page of that provider.
 */
export const KNOWN_CAPABILITIES = [
  "content.submit",
  "content.submit_file",
  "platform.operations.inspect",
  "platform.schedules.inspect",
  "platform.audit.inspect",
  "ai.archive.chatgpt",
  "library.read_state",
  "library.search",
  "notes.vaults",
  "sessions.passkeys",
  "sites.manage",
  "social.x",
  "social_exports.instagram",
  "social_exports.threads",
  "telegram.mini_app",
] as const

export type CapabilityName = (typeof KNOWN_CAPABILITIES)[number]

/**
 * The services behind Platform that a feature can need, by the name of their
 * section in `services` of the capability document. Platform has a closed table
 * of these names (its docs/specs/edge-gateway.md).
 */
export type ServiceName =
  "claude" | "github" | "instagram" | "threads" | "vault"
