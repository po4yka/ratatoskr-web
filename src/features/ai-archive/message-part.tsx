import { useCallback } from "react"
import { Problem } from "@/components/problem"
import { useList } from "@/lib/use-list"
import { wordsFor } from "@/lib/words"
import type { ArchiveMessagePart } from "./archive-source"
import { describeArchive, type Archive } from "./archive-words"
import { LongText } from "./long-text"

export interface MessageAt {
  readonly source: string
  readonly message: string
}

/** One part of a message, with the rest of a long text. */
export function MessagePart({
  archive: { reads, words },
  at,
  part,
}: {
  readonly archive: Archive
  readonly at: MessageAt
  readonly part: ArchiveMessagePart
}) {
  const { index, kind, name, format } = part
  const text =
    part.text === null ? (
      <p className="text-body text-muted-foreground">
        The archive has no text for this part.
      </p>
    ) : (
      <LongText
        describe={describeArchive(words)}
        first={part}
        isCode={format === "json" || kind === "code"}
        load={(cursor, signal) =>
          reads.part({ ...at, index }, { cursor, signal })
        }
      />
    )
  if (words.saidKinds.has(kind) && format !== "json") return text

  const title = wordsFor(words.kinds, kind)
  const note = words.kindNotes.get(kind)
  return (
    <details className="flex min-w-0 flex-col rounded-lg border border-border p-3">
      <summary className="min-h-6 cursor-pointer text-body font-medium break-words">
        {name === null ? title : `${title}: ${name}`}
      </summary>
      <div className="flex flex-col gap-3 pt-3">
        {note === undefined ? null : (
          <p className="text-caption text-muted-foreground">{note}</p>
        )}
        {text}
      </div>
    </details>
  )
}

/** A part that did not fit the page of its message. */
export function LaterPart({
  archive,
  at: { source, message },
  index,
}: {
  readonly archive: Archive
  readonly at: MessageAt
  readonly index: number
}) {
  const { reads, words } = archive
  const { value, failure, pending, refresh } = useList(
    useCallback(
      (signal: AbortSignal) =>
        reads.part({ source, message, index }, { cursor: null, signal }),
      [reads, source, message, index]
    )
  )
  if (pending) return <p role="status">{`Loading part ${index + 1}`}</p>
  return value === null ? (
    <Problem onRetry={refresh}>
      {describeArchive(words)(failure, "The part could not load.")}
    </Problem>
  ) : (
    <MessagePart archive={archive} at={{ source, message }} part={value} />
  )
}
