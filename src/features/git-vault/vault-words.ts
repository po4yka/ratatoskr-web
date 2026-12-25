import { describeServiceFailure } from "@/lib/service-failure"
import { spaced, wordsFor } from "@/lib/words"
import type { VaultMirror } from "./vault-source"

/** One sentence for a failed read of Git Vault. */
export const describeVaultFailure = (failure: unknown, fallback: string) =>
  describeServiceFailure(failure, { service: "Git Vault", fallback })

const STATES = new Map([
  ["requested", "Waits for its first copy"],
  ["cloning", "The first copy runs"],
  ["ready", "Fetched"],
  ["fetching", "A fetch runs"],
  ["snapshotting", "A snapshot is being built"],
  ["verifying", "A snapshot is being checked"],
  ["healthy", "Healthy"],
  ["degraded", "Has a problem"],
  ["paused", "Paused"],
  ["excluded", "No longer updated"],
  ["deleting", "Is being deleted"],
  ["deleted", "Deleted"],
])
export const stateText = (state: string) => wordsFor(STATES, state)

const PROBLEMS = new Map([
  ["vault.remote.unavailable", "GitHub did not answer. Vault tries again."],
  [
    "vault.remote.rate_limited",
    "GitHub refused more requests for now. Vault tries again later.",
  ],
  [
    "vault.storage.disk_full",
    "The disk of the server has too little space. Its operator has to make room.",
  ],
  [
    "vault.storage.quota_exceeded",
    "The space that is configured for Vault is used up. Its operator has to raise the limit or make room.",
  ],
  [
    "vault.dependency.unavailable",
    "A part of the server that Vault needs did not work.",
  ],
  ["vault.operation.interrupted", "The last backup was interrupted."],
  [
    "vault.auth.required",
    "GitHub asks for a login, and Vault has none that works for this repository.",
  ],
  [
    "vault.repository.unavailable",
    "The repository is gone from GitHub or became private.",
  ],
  [
    "vault.repository.too_large",
    "The repository is larger than Vault may keep.",
  ],
  [
    "vault.source.unsupported",
    "Vault cannot back up this repository, for example because it is empty.",
  ],
  [
    "vault.source.unknown",
    "Vault does not know the address of the repository yet.",
  ],
  [
    "vault.collector.unsupported",
    "This server is not set up for a part that the backup asks for.",
  ],
  ["vault.mirror.corrupt", "The mirror on the server is damaged or missing."],
  ["vault.artifact.verification_failed", "A snapshot did not pass its check."],
  [
    "vault.manifest.mismatch",
    "A snapshot does not match its list of contents.",
  ],
  [
    "vault.lfs.incomplete",
    "Large files (LFS) of the repository are missing or damaged.",
  ],
  ["vault.offsite.mismatch", "The copy in S3 differs from the snapshot."],
  ["vault.restore.drill_failed", "The last restore drill failed."],
  [
    "vault.path.unsafe",
    "The repository has a path that Vault refuses for safety.",
  ],
])

const GONE = new Set(["deleting", "deleted"])
/** The policy wants no more updates, and Vault has not begun to delete. */
export const isKeptOnly = ({ policy, state }: VaultMirror) =>
  policy.level === "none" && !GONE.has(state)

/** Why the mirror has a problem, or null without one. */
export function problemText(mirror: VaultMirror): string | null {
  const { failure_code } = mirror
  if (failure_code === null || isKeptOnly(mirror)) return null
  return (
    PROBLEMS.get(failure_code) ??
    `Vault could not finish the last backup (${failure_code}).`
  )
}

const REASONS = new Map([
  ["hash_mismatch", "the bytes are not the ones that were written"],
  ["manifest_invalid", "the list of contents is damaged"],
  ["bundle_invalid", "Git cannot read the snapshot"],
  ["isolation_failed", "the server could not run it apart from the rest"],
  ["ref_mismatch", "the branches and tags did not match"],
  ["replica_unavailable", "the storage did not answer"],
  ["lfs_invalid", "large files (LFS) are missing or damaged"],
  ["timed_out", "it took too long"],
  ["disk_full", "the disk was full"],
])
export const reasonText = (code: string | null) =>
  code === null ? "no reason was given" : (REASONS.get(code) ?? spaced(code))

interface Outcome {
  readonly outcome: string
  readonly failure_code: string | null
}
/** The end of a check or a drill. Another value than the two known ones stays. */
export function outcomeText({ outcome, failure_code }: Outcome): string {
  if (outcome === "failed") return `Failed: ${reasonText(failure_code)}`
  return outcome === "passed" ? "Passed" : outcome
}

export const nameOf = ({
  kind,
  full_name,
}: Pick<VaultMirror, "kind" | "full_name">) => {
  const name = full_name ?? "A repository without a name"
  return kind === "wiki"
    ? `Wiki of ${full_name ?? "a repository without a name"}`
    : name
}

export const NO_BACKUP = "No backup yet: no snapshot has passed its check."
export const KEPT_ONLY = "Vault keeps this mirror and no longer updates it."
