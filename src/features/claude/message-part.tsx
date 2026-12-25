import { useCallback } from "react"
import { Problem } from "@/components/problem"
import { useList } from "@/lib/use-list"
import { wordsFor } from "@/lib/words"
import type { ClaudeMessagePart } from "./claude-source"
import { describeClaudeFailure } from "./claude-words"
import { LongText } from "./long-text"
import { useClaudeSource } from "./use-claude-source"

/** What was said to the reader. Everything else is folded. */
const SAID = new Set(["text", "markdown"])
const KINDS = new Map([
  ["thinking", "Thinking"],
  ["tool_call", "Tool call"],
  ["tool_result", "Tool result"],
  ["image", "Image"],
  ["document", "Document"],
  ["attachment", "Attachment"],
  ["file", "File"],
  ["citation", "Citation"],
  ["injected_prompt", "Inserted prompt"],
  ["code", "Code"],
  ["artifact", "Artifact"],
  ["unknown", "Unknown block"],
])

export interface MessageAt {
  readonly source: string
  readonly message: string
}

/** One part of a message, with the rest of a long text. */
export function MessagePart({
  at,
  part,
}: {
  readonly at: MessageAt
  readonly part: ClaudeMessagePart
}) {
  const archive = useClaudeSource()
  const { index, kind, name, format } = part
  const text =
    part.text === null ? (
      <p className="text-body text-muted-foreground">
        The archive has no text for this part.
      </p>
    ) : (
      <LongText
        first={part}
        isCode={format === "json" || kind === "code"}
        load={(cursor, signal) =>
          archive.part({ ...at, index }, { cursor, signal })
        }
      />
    )
  if (SAID.has(kind) && format !== "json") return text

  const title = wordsFor(KINDS, kind)
  return (
    <details className="flex min-w-0 flex-col rounded-lg border border-border p-3">
      <summary className="min-h-6 cursor-pointer text-body font-medium break-words">
        {name === null ? title : `${title}: ${name}`}
      </summary>
      <div className="pt-3">{text}</div>
    </details>
  )
}

/** A part that did not fit the page of its message. */
export function LaterPart({
  at: { source, message },
  index,
}: {
  readonly at: MessageAt
  readonly index: number
}) {
  const archive = useClaudeSource()
  const { value, failure, pending, refresh } = useList(
    useCallback(
      (signal: AbortSignal) =>
        archive.part({ source, message, index }, { cursor: null, signal }),
      [archive, source, message, index]
    )
  )
  if (pending) return <p role="status">{`Loading part ${index + 1}`}</p>
  return value === null ? (
    <Problem onRetry={refresh}>
      {describeClaudeFailure(failure, "The part could not load.")}
    </Problem>
  ) : (
    <MessagePart at={{ source, message }} part={value} />
  )
}
