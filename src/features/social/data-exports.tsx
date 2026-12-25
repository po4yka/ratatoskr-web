import { Card } from "@/components/card"
import { Counts } from "@/components/counts"
import { CursorList } from "@/components/cursor-list"
import { When } from "@/features/sessions/site-session-group"
import { useCursorList } from "@/lib/use-cursor-list"
import { spaced, wordsFor } from "@/lib/words"
import type { DataExport, ExportProvider } from "./social-source"
import { describeSocialFailure } from "./social-words"
import { useSocialSource } from "./use-social-source"

const STATES = new Map([
  ["received", "Received"],
  ["inspected", "Checked, not read yet"],
  ["parsed", "Read, not compared yet"],
  ["reconciled", "Imported and compared"],
  ["running", "The import runs"],
  ["completed", "Imported"],
  ["completed_with_warnings", "Imported with warnings"],
  ["failed", "The import failed"],
])

function Comparison({
  completeness,
}: {
  readonly completeness: NonNullable<DataExport["completeness"]>
}) {
  const { matched, export_only, capture_only, not_comparable } = completeness
  return (
    <>
      <Counts
        counts={{
          "in the export and saved here": matched,
          "only in the export": export_only,
          "only saved here": capture_only,
          "not comparable": not_comparable,
        }}
        label="Comparison"
      />
      <p className="text-body break-words">{completeness.disclaimer}</p>
      {completeness.warnings.length === 0 ? null : (
        <p className="text-body break-words">
          {`Warnings: ${completeness.warnings.map(spaced).join(", ")}.`}
        </p>
      )}
    </>
  )
}

function ExportItem({ record }: { readonly record: DataExport }) {
  const { state, failure, received_at, size_bytes, records } = record
  return (
    <li className="flex min-w-0 flex-col gap-2 border-t border-border pt-4 first:border-t-0 first:pt-0">
      <h3 className="text-body font-medium break-words">
        {wordsFor(STATES, state)}
      </h3>
      <p className="text-caption text-muted-foreground">
        Arrived <When none="at an unknown time" value={received_at} />
        {` · ${size_bytes.toLocaleString()} bytes`}
      </p>
      {failure === null ? null : (
        <p className="text-body break-words">{`Reason: ${failure}`}</p>
      )}
      {records === null ? null : (
        <Counts counts={{ ...records }} label="What the import found" />
      )}
      {record.completeness === null ? null : (
        <Comparison completeness={record.completeness} />
      )}
    </li>
  )
}

/** The data exports. Without one there is nothing to say about them. */
export function DataExports({
  provider,
}: {
  readonly provider: ExportProvider
}) {
  const list = useCursorList(useSocialSource(provider).exports)
  if (list.items.length === 0 && !list.hasFailed && !list.hasMore) return null
  return (
    <Card title="Data exports">
      <CursorList
        describe={(failure) =>
          describeSocialFailure(provider)(
            failure,
            "The data exports could not load."
          )
        }
        empty=""
        label="Data exports"
        list={list}
      >
        {(record) => <ExportItem key={record.data_export_id} record={record} />}
      </CursorList>
    </Card>
  )
}
