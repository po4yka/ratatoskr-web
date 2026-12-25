import { useCallback } from "react"
import { useSearchParams } from "react-router"
import { CursorList } from "@/components/cursor-list"
import { useCursorList } from "@/lib/use-cursor-list"
import { uuidOf } from "@/lib/uuid"
import { Entry } from "@/components/entry"
import { PlainLink } from "@/components/plain-link"
import { ArchiveView } from "@/features/ai-archive/archive-view"
import { UpstreamNote } from "./upstream-note"
import {
  ARCHIVE,
  artifactTitle,
  CLAUDE_WORDS,
  describeClaudeFailure,
} from "./claude-words"
import { useClaudeSource } from "./use-claude-source"

const describe = (failure: unknown) =>
  describeClaudeFailure(failure, "The Artifacts could not load.")

export function ArtifactsPage() {
  const archive = useClaudeSource()
  const conversation = uuidOf(useSearchParams()[0].get("conversation"))
  const list = useCursorList(
    useCallback(
      (cursor: string | null, signal: AbortSignal) =>
        archive.artifacts(conversation, { cursor, signal }),
      [archive, conversation]
    )
  )
  return (
    <ArchiveView view="Artifacts" words={CLAUDE_WORDS}>
      {conversation === null ? null : (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-body">Only those of one conversation.</p>
          <PlainLink to={`${ARCHIVE}/artifacts`}>Show all Artifacts</PlainLink>
        </div>
      )}
      <CursorList
        describe={describe}
        empty={
          conversation === null
            ? "Your archive has no Artifact yet."
            : "This conversation made no Artifact."
        }
        label="Artifacts"
        list={list}
      >
        {(artifact) => (
          <Entry
            key={artifact.artifact_id}
            title={artifactTitle(artifact)}
            to={`${ARCHIVE}/artifacts/${encodeURIComponent(artifact.artifact_id)}`}
          >
            <p className="text-caption break-words text-muted-foreground">
              {[
                artifact.type ?? "Unknown type",
                `${artifact.version_count} ${artifact.version_count === 1 ? "version" : "versions"}`,
              ].join(" · ")}
            </p>
            <UpstreamNote state={artifact.upstream_state} />
          </Entry>
        )}
      </CursorList>
    </ArchiveView>
  )
}
