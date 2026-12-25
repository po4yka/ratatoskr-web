import { useCallback, type ReactNode } from "react"
import { Counts } from "@/components/counts"
import { CursorList } from "@/components/cursor-list"
import { When } from "@/features/sessions/site-session-group"
import { useCursorList } from "@/lib/use-cursor-list"
import { spaced, wordsFor } from "@/lib/words"
import type { ArchiveTypes } from "./archive-source"
import { ArchiveView } from "./archive-view"
import { describeArchive, type Archive } from "./archive-words"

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

type Completeness = ArchiveTypes["import"]["completeness"]

function Reading({ completeness }: { readonly completeness: Completeness }) {
  if (completeness === null)
    return <p className="text-body">There is no report yet.</p>
  const { status, warnings } = completeness
  return (
    <>
      <p className="text-body break-words">{wordsFor(COVERAGE, status)}</p>
      {warnings.length === 0 ? null : (
        <p className="text-body break-words">
          {`Warnings: ${warnings.map(spaced).join(", ")}.`}
        </p>
      )}
    </>
  )
}

const found = (completeness: Completeness) =>
  Object.fromEntries(
    Object.entries(completeness?.counts ?? {}).filter(([, count]) => count > 0)
  )

function ImportItem({
  record: { state, acquisition, received_at, finished_at, size_bytes, ...rest },
  acquisitions,
  children,
}: {
  readonly record: ArchiveTypes["import"]
  readonly acquisitions: ReadonlyMap<string, string>
  readonly children: ReactNode
}) {
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-5 shadow-subtle">
      <h2 className="text-subheading font-semibold">
        {wordsFor(STATES, state)}
      </h2>
      <p className="text-caption break-words text-muted-foreground">
        {wordsFor(acquisitions, acquisition)}
        {` · ${size_bytes.toLocaleString()} bytes · Arrived `}
        <When none="at an unknown time" value={received_at} />
        {finished_at === null ? null : (
          <>
            {" · Ended "}
            <When none="at an unknown time" value={finished_at} />
          </>
        )}
      </p>
      <Reading completeness={rest.completeness} />
      {children}
      {rest.completeness === null ? null : (
        <Counts
          counts={found(rest.completeness)}
          label="What the import found"
        />
      )}
    </li>
  )
}

export function ImportsPage<Types extends ArchiveTypes>({
  archive: { reads, words },
  note,
}: {
  readonly archive: Archive<Types>
  /** What this archive alone knows about an import, among the loaded ones. */
  readonly note?: (
    record: Types["import"],
    loaded: readonly Types["import"][]
  ) => ReactNode
}) {
  const list = useCursorList(
    useCallback(
      (cursor: string | null, signal: AbortSignal) =>
        reads.imports({ cursor, signal }),
      [reads]
    )
  )
  return (
    <ArchiveView view="Imports" words={words}>
      <p className="text-body">
        {`The Export Agent on your computer brings the exports of ${words.name}. This page shows what became of them.`}
      </p>
      <CursorList
        describe={(failure) =>
          describeArchive(words)(failure, "The imports could not load.")
        }
        empty="No export has arrived yet."
        label="Imports"
        list={list}
      >
        {(record) => (
          <ImportItem
            acquisitions={words.acquisitions}
            key={record.import_id}
            record={record}
          >
            {note?.(record, list.items)}
          </ImportItem>
        )}
      </CursorList>
    </ArchiveView>
  )
}
