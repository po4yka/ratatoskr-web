import { useCallback } from "react"
import { Card } from "@/components/card"
import { CursorList } from "@/components/cursor-list"
import { When } from "@/features/sessions/site-session-group"
import { useCursorList } from "@/lib/use-cursor-list"
import { wordsFor } from "@/lib/words"
import { useVaultSource } from "./use-vault-source"
import type { VaultDrill } from "./vault-source"
import { describeVaultFailure, nameOf, reasonText } from "./vault-words"

const SOURCES = new Map([
  ["local", "from this server"],
  ["replica", "from the copy in S3"],
])

function resultText({ outcome, failure_code }: VaultDrill): string {
  if (outcome === "failed")
    return `The restore failed: ${reasonText(failure_code)}.`
  return outcome === "passed" ? "The restore worked." : outcome
}

function DrillItem({ drill }: { readonly drill: VaultDrill }) {
  const { finished_at, source, restored_refs, expected_refs, lfs_restored } =
    drill
  return (
    <li className="flex min-w-0 flex-col gap-1 border-t border-border pt-4 first:border-t-0 first:pt-0">
      <h3 className="text-body font-medium break-words">{nameOf(drill)}</h3>
      <p className="text-body break-words">{resultText(drill)}</p>
      <p className="text-caption break-words text-muted-foreground">
        <When none="At an unknown time" value={finished_at} />
        {` · ${wordsFor(SOURCES, source)} · ${restored_refs} of ${expected_refs} branches and tags`}
        {lfs_restored === null
          ? null
          : ` · large files (LFS) ${lfs_restored ? "restored" : "not restored"}`}
      </p>
    </li>
  )
}

/** The restore drills of all mirrors, the newest first. */
export function Drills() {
  const source = useVaultSource()
  const list = useCursorList(
    useCallback(
      (cursor: string | null, signal: AbortSignal) =>
        source.drills({ cursor, signal }),
      [source]
    )
  )
  return (
    <Card title="Restore drills">
      <CursorList
        describe={(failure) =>
          describeVaultFailure(failure, "The restore drills could not load.")
        }
        empty="No restore was tried yet."
        label="Restore drills"
        list={list}
      >
        {(drill) => <DrillItem drill={drill} key={drill.drill_id} />}
      </CursorList>
    </Card>
  )
}
