import { useCallback } from "react"
import { useParams } from "react-router"
import { CursorList } from "@/components/cursor-list"
import { Entry } from "@/components/entry"
import { When } from "@/features/sessions/site-session-group"
import { useCursorList } from "@/lib/use-cursor-list"
import { Drills } from "./drills"
import { MirrorPage } from "./mirror-page"
import { Overview } from "./overview"
import { useVaultSource } from "./use-vault-source"
import type { VaultMirror } from "./vault-source"
import {
  describeVaultFailure,
  isKeptOnly,
  KEPT_ONLY,
  nameOf,
  NO_BACKUP,
  problemText,
  stateText,
} from "./vault-words"

function MirrorEntry({ mirror }: { readonly mirror: VaultMirror }) {
  const backup = mirror.last_verified_snapshot
  const problem = problemText(mirror)
  return (
    <Entry
      title={nameOf(mirror)}
      to={`/vault/${encodeURIComponent(mirror.mirror_id)}`}
    >
      <p className="text-body">
        {backup === null ? (
          NO_BACKUP
        ) : (
          <>
            Last backup:{" "}
            <When none="at an unknown time" value={backup.created_at} />
          </>
        )}
      </p>
      <p className="text-caption break-words text-muted-foreground">
        {isKeptOnly(mirror) ? KEPT_ONLY : stateText(mirror.state)}
      </p>
      {problem === null ? null : (
        <p className="text-body break-words">{problem}</p>
      )}
    </Entry>
  )
}

function Vault() {
  const source = useVaultSource()
  const list = useCursorList(
    useCallback(
      (cursor: string | null, signal: AbortSignal) =>
        source.mirrors({ cursor, signal }),
      [source]
    )
  )
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-heading-sm font-semibold">Git Vault</h1>
      <Overview />
      <h2 className="text-heading-sm font-semibold">Mirrors</h2>
      <CursorList
        describe={(failure) =>
          describeVaultFailure(failure, "The mirrors could not load.")
        }
        empty="Vault has no mirror of yours yet. It makes one for each repository that your catalog asks it to back up."
        label="Mirrors"
        list={list}
      >
        {(mirror) => <MirrorEntry key={mirror.mirror_id} mirror={mirror} />}
      </CursorList>
      <Drills />
    </section>
  )
}

/** `/vault`, and `/vault/<id>` for one mirror. */
export default function VaultPage() {
  const { mirrorId } = useParams()
  return mirrorId === undefined ? (
    <Vault />
  ) : (
    // Nothing of one mirror may stay for the next one.
    <MirrorPage key={mirrorId} mirrorId={mirrorId} />
  )
}
