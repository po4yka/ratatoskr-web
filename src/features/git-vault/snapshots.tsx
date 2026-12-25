import { useCallback } from "react"
import { Card } from "@/components/card"
import { CursorList } from "@/components/cursor-list"
import { When } from "@/features/sessions/site-session-group"
import { sizeText } from "@/lib/size-text"
import { useCursorList } from "@/lib/use-cursor-list"
import { wordsFor } from "@/lib/words"
import { useVaultSource } from "./use-vault-source"
import type { VaultSnapshot } from "./vault-source"
import { describeVaultFailure, outcomeText } from "./vault-words"

const STATES = new Map([
  ["built", "Built"],
  ["verifying", "Is being checked"],
  ["verified", "Checked"],
  ["offsite_uploading", "Is being copied to S3"],
  ["offsite_verified", "Checked, also in S3"],
  ["restore_testing", "A restore drill runs"],
  ["restorable", "Checked, and restored in a drill"],
])
const PINS = new Map([
  ["operator", "The operator protects this snapshot from deletion."],
  ["user", "A user protects this snapshot from deletion."],
  [
    "replaced_history",
    "The history of the repository was replaced, so Vault protects this older copy. Only the operator can release it.",
  ],
])
const pinText = (source: string) =>
  PINS.get(source) ?? `Protected from deletion (${source}).`

/** A check or a drill of the snapshot, or that there was none. */
function Proof({
  name,
  none,
  of,
}: {
  readonly name: string
  readonly none: string
  readonly of: VaultSnapshot["last_check"] | VaultSnapshot["last_drill"]
}) {
  return (
    <li>
      {of === null ? (
        none
      ) : (
        <>
          {`${name}: ${outcomeText(of)}, `}
          <When none="at an unknown time" value={of.finished_at} />
        </>
      )}
    </li>
  )
}

/** What proves that the snapshot can be used. */
function Proofs({ snapshot }: { readonly snapshot: VaultSnapshot }) {
  const { last_check, last_copy, last_drill } = snapshot
  return (
    <ul className="flex flex-col gap-1 text-body">
      <Proof name="Check" none="Not checked yet" of={last_check} />
      <li>
        {last_copy === null ? (
          "Not copied to S3"
        ) : (
          <>
            Copied to S3,{" "}
            <When none="at an unknown time" value={last_copy.copied_at} />
          </>
        )}
      </li>
      <Proof
        name="Restore drill"
        none="Not restored in a drill yet"
        of={last_drill}
      />
    </ul>
  )
}

function SnapshotItem({ snapshot }: { readonly snapshot: VaultSnapshot }) {
  const { created_at, state, size_bytes, includes_lfs, pins } = snapshot
  return (
    <li className="flex min-w-0 flex-col gap-2 border-t border-border pt-4 first:border-t-0 first:pt-0">
      <h3 className="text-body font-medium">
        <When none="At an unknown time" value={created_at} />
      </h3>
      <p className="text-caption break-words text-muted-foreground">
        {`${wordsFor(STATES, state)} · ${sizeText(size_bytes)}${includes_lfs ? " · with large files (LFS)" : ""}`}
      </p>
      <Proofs snapshot={snapshot} />
      {pins.map(({ pin_id, source }) => (
        <p className="text-body break-words" key={pin_id}>
          {pinText(source)}
        </p>
      ))}
    </li>
  )
}

/** The snapshots of a mirror that Vault keeps, the newest first. */
export function Snapshots({ mirrorId }: { readonly mirrorId: string }) {
  const source = useVaultSource()
  const list = useCursorList(
    useCallback(
      (cursor: string | null, signal: AbortSignal) =>
        source.snapshots(mirrorId, { cursor, signal }),
      [source, mirrorId]
    )
  )
  return (
    <Card title="Snapshots">
      <CursorList
        describe={(failure) =>
          describeVaultFailure(failure, "The snapshots could not load.")
        }
        empty="Vault keeps no snapshot of this mirror."
        label="Snapshots"
        list={list}
      >
        {(snapshot) => (
          <SnapshotItem key={snapshot.snapshot_id} snapshot={snapshot} />
        )}
      </CursorList>
    </Card>
  )
}
