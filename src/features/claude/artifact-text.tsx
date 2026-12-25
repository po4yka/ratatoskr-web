import { useCallback } from "react"
import { Problem } from "@/components/problem"
import { isNotFound } from "@/lib/request-failure"
import { useList } from "@/lib/use-list"
import type { ClaudeArtifactText } from "./claude-source"
import { describeClaudeFailure } from "./claude-words"
import { LongText } from "@/features/ai-archive/long-text"
import { useClaudeSource } from "./use-claude-source"

const noText = ({ size_bytes }: ClaudeArtifactText) =>
  size_bytes === null
    ? "The archive has no text for this version."
    : "The stored bytes are not text, so this page cannot show them."

/** The text of one version. Whatever its type is, it never runs as a page. */
export function ArtifactText({
  artifact,
  version,
}: {
  readonly artifact: string
  readonly version: string
}) {
  const archive = useClaudeSource()
  const { value, failure, pending, refresh } = useList(
    useCallback(
      (signal: AbortSignal) =>
        archive.version({ artifact, version }, { cursor: null, signal }),
      [archive, artifact, version]
    )
  )
  if (pending) return <p role="status">Loading the text</p>
  if (isNotFound(failure))
    return <p className="text-body">The Artifact has no such version.</p>
  if (value === null)
    return (
      <Problem onRetry={refresh}>
        {describeClaudeFailure(failure, "The text could not load.")}
      </Problem>
    )
  return (
    <>
      <p className="text-caption break-words text-muted-foreground">
        {`Version ${value.index + 1} · ${value.media_type ?? "Unknown type"}`}
      </p>
      {value.text === null ? (
        <p className="text-body">{noText(value)}</p>
      ) : (
        <LongText
          describe={describeClaudeFailure}
          first={value}
          isCode
          load={(cursor, signal) =>
            archive.version({ artifact, version }, { cursor, signal })
          }
        />
      )}
    </>
  )
}
