import { useCallback } from "react"
import { Card } from "@/components/card"
import { Fact, Facts } from "@/components/facts"
import { PlainLink } from "@/components/plain-link"
import { RecordPage } from "@/components/record-page"
import { When } from "@/features/sessions/site-session-group"
import { sizeText } from "@/lib/size-text"
import { useList } from "@/lib/use-list"
import { wordsFor } from "@/lib/words"
import { Snapshots } from "./snapshots"
import { useVaultSource } from "./use-vault-source"
import type { VaultMirror } from "./vault-source"
import {
  describeVaultFailure,
  isKeptOnly,
  KEPT_ONLY,
  nameOf,
  NO_BACKUP,
  outcomeText,
  problemText,
  stateText,
} from "./vault-words"

const LEVELS = new Map([
  ["none", "Nothing new"],
  ["metadata_only", "Only facts about the repository"],
  ["git_mirror", "The Git history"],
  ["git_mirror_with_lfs", "The Git history and large files (LFS)"],
  ["complete_archive", "Everything that Vault can keep"],
])
const CADENCES = new Map([
  ["eager", "Once an hour"],
  ["daily", "Once a day"],
  ["weekly", "Once a week"],
])

/** The end of a check or a drill, with its time. */
function Outcome({
  of,
}: {
  readonly of: VaultMirror["last_check"] | VaultMirror["last_drill"]
}) {
  return of === null ? (
    "None yet"
  ) : (
    <>
      {`${outcomeText(of)}, `}
      <When none="at an unknown time" value={of.finished_at} />
    </>
  )
}

function Backup({ mirror }: { readonly mirror: VaultMirror }) {
  const { last_verified_snapshot: backup, last_copy, last_fetch_at } = mirror
  return (
    <Card title="Backup">
      {backup === null ? <p className="text-body">{NO_BACKUP}</p> : null}
      <Facts>
        {backup === null ? null : (
          <>
            <Fact name="Last backup">
              <When none="At an unknown time" value={backup.created_at} />
            </Fact>
            <Fact name="Checked">
              <When none="At an unknown time" value={backup.verified_at} />
            </Fact>
          </>
        )}
        <Fact name="Last check">
          <Outcome of={mirror.last_check} />
        </Fact>
        <Fact name="Last restore drill">
          <Outcome of={mirror.last_drill} />
        </Fact>
        <Fact name="Last copy in S3">
          <When none="None" value={last_copy?.copied_at} />
        </Fact>
        <Fact name="Copy in S3 read back">
          <When none="Not known" value={last_copy?.verified_at} />
        </Fact>
        <Fact name="Last fetch from GitHub">
          <When none="None yet" value={last_fetch_at} />
        </Fact>
      </Facts>
      <p className="text-caption text-muted-foreground">
        A fetch alone is not a backup. Only a snapshot that passed its check is
        one.
      </p>
    </Card>
  )
}

function wanted({ policy }: VaultMirror): string {
  const parts = [
    policy.include_wiki ? "Wiki" : null,
    policy.include_releases ? "Releases" : null,
    policy.include_issues ? "Issues" : null,
  ].filter((part) => part !== null)
  return parts.length === 0 ? "Nothing" : parts.join(", ")
}

function Policy({ mirror }: { readonly mirror: VaultMirror }) {
  const { policy, size_bytes, added_at, repository_id } = mirror
  return (
    <Card title="What Vault keeps">
      <Facts>
        <Fact name="Content">{wordsFor(LEVELS, policy.level)}</Fact>
        {isKeptOnly(mirror) ? null : (
          <>
            <Fact name="How often">{wordsFor(CADENCES, policy.cadence)}</Fact>
            <Fact name="Also asked for">{wanted(mirror)}</Fact>
          </>
        )}
        <Fact name="Size of the mirror">
          {size_bytes === null ? "Not known" : sizeText(size_bytes)}
        </Fact>
        <Fact name="In Vault since">
          <When none="Not known" value={added_at} />
        </Fact>
      </Facts>
      {repository_id === null ? null : (
        <PlainLink to={`/github/${encodeURIComponent(repository_id)}`}>
          Its page in your catalog
        </PlainLink>
      )}
    </Card>
  )
}

/** One mirror with its snapshots. */
export function MirrorPage({ mirrorId }: { readonly mirrorId: string }) {
  const source = useVaultSource()
  const record = useList(
    useCallback(
      (signal: AbortSignal) => source.mirror(mirrorId, signal),
      [source, mirrorId]
    )
  )
  return (
    <RecordPage
      back={{ to: "/vault", label: "All mirrors" }}
      describe={describeVaultFailure}
      missing="Vault has no mirror of yours at this address."
      noun="mirror"
      record={record}
      titleOf={nameOf}
    >
      {(mirror) => (
        <>
          <p className="text-body">
            {isKeptOnly(mirror) ? KEPT_ONLY : stateText(mirror.state)}
          </p>
          {problemText(mirror) === null ? null : (
            <p className="text-body break-words">{problemText(mirror)}</p>
          )}
          <Backup mirror={mirror} />
          <Policy mirror={mirror} />
          <Snapshots mirrorId={mirror.mirror_id} />
        </>
      )}
    </RecordPage>
  )
}
