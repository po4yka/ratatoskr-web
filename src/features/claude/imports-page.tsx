import { useCallback } from "react"
import { Counts } from "@/components/counts"
import { CursorList } from "@/components/cursor-list"
import { When } from "@/features/sessions/site-session-group"
import { useCursorList } from "@/lib/use-cursor-list"
import { spaced, wordsFor } from "@/lib/words"
import { ArchiveView } from "./archive-view"
import type { ClaudeImport } from "./claude-source"
import { describeClaudeFailure } from "./claude-words"
import { useClaudeSource } from "./use-claude-source"

const STATES = new Map([
  ["pending", "The import runs"],
  ["completed", "Imported"],
  ["partial", "Partly imported"],
  ["failed", "The import failed"],
  ["quarantined", "Quarantined"],
  ["cancelled", "Cancelled"],
])
const COVERAGE = new Map([
  ["complete", "The export was read completely."],
  ["structurally_partial", "Not everything of the export was understood."],
  ["assets_partial", "Files that the export names are missing."],
  ["unknown", "It is not known how much of the export was read."],
])
const ACQUISITION = new Map([["consumer_export", "Export of Claude"]])

function Completeness({
  completeness,
}: {
  readonly completeness: ClaudeImport["completeness"]
}) {
  if (completeness === null)
    return <p className="text-body">There is no report yet.</p>
  const { status, warnings, unconfirmed_part_names, counts } = completeness
  const found = Object.fromEntries(
    Object.entries(counts).filter(([, count]) => count > 0)
  )
  return (
    <>
      <p className="text-body break-words">{wordsFor(COVERAGE, status)}</p>
      {warnings.length === 0 ? null : (
        <p className="text-body break-words">
          {`Warnings: ${warnings.map(spaced).join(", ")}.`}
        </p>
      )}
      {unconfirmed_part_names.length === 0 ? null : (
        <p className="text-body break-words">
          {`Files of the export that are not proven to have arrived: ${unconfirmed_part_names.join(", ")}.`}
        </p>
      )}
      <Counts counts={found} label="What the import found" />
    </>
  )
}

function ImportItem({ record }: { readonly record: ClaudeImport }) {
  const { state, acquisition, received_at, finished_at, size_bytes } = record
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-5 shadow-subtle">
      <h2 className="text-subheading font-semibold">
        {wordsFor(STATES, state)}
      </h2>
      <p className="text-caption break-words text-muted-foreground">
        {wordsFor(ACQUISITION, acquisition)}
        {` · ${size_bytes.toLocaleString()} bytes · Arrived `}
        <When none="at an unknown time" value={received_at} />
        {finished_at === null ? null : (
          <>
            {" · Ended "}
            <When none="at an unknown time" value={finished_at} />
          </>
        )}
      </p>
      <Completeness completeness={record.completeness} />
    </li>
  )
}

const describe = (failure: unknown) =>
  describeClaudeFailure(failure, "The imports could not load.")

export function ImportsPage() {
  const archive = useClaudeSource()
  const list = useCursorList(
    useCallback(
      (cursor: string | null, signal: AbortSignal) =>
        archive.imports({ cursor, signal }),
      [archive]
    )
  )
  return (
    <ArchiveView view="Imports">
      <p className="text-body">
        The Export Agent on your computer brings the exports of Claude. This
        page shows what became of them.
      </p>
      <CursorList
        describe={describe}
        empty="No export has arrived yet."
        label="Imports"
        list={list}
      >
        {(record) => <ImportItem key={record.import_id} record={record} />}
      </CursorList>
    </ArchiveView>
  )
}
