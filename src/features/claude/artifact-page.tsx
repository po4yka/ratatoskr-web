import { useCallback } from "react"
import { Link, useSearchParams } from "react-router"
import { Card } from "@/components/card"
import { CursorList } from "@/components/cursor-list"
import { Fact, Facts } from "@/components/facts"
import { RecordPage } from "@/components/record-page"
import { When } from "@/features/sessions/site-session-group"
import { useCursorList } from "@/lib/use-cursor-list"
import { useList } from "@/lib/use-list"
import { uuidOf } from "@/lib/uuid"
import { PlainLink } from "@/components/plain-link"
import { ArtifactText } from "./artifact-text"
import type { ClaudeArtifact } from "./claude-source"
import {
  ARCHIVE,
  artifactTitle,
  describeClaudeFailure,
  upstreamText,
} from "./claude-words"
import { useClaudeSource } from "./use-claude-source"

const describe = (failure: unknown) =>
  describeClaudeFailure(failure, "The versions could not load.")

function Versions({
  artifact,
  open,
}: {
  readonly artifact: string
  /** The version whose text is on the page. */
  readonly open: string | null
}) {
  const archive = useClaudeSource()
  const list = useCursorList(
    useCallback(
      (cursor: string | null, signal: AbortSignal) =>
        archive.versions(artifact, { cursor, signal }),
      [archive, artifact]
    )
  )
  return (
    <CursorList
      describe={describe}
      empty="The archive has no version of it."
      label="Versions"
      list={list}
    >
      {({ version_id, index, first_seen_at }) => (
        <li className="flex flex-wrap items-center gap-3" key={version_id}>
          <Link
            aria-current={version_id === open ? "true" : undefined}
            className="inline-flex min-h-7 items-center text-body underline underline-offset-4 aria-[current]:font-semibold"
            to={`?version=${encodeURIComponent(version_id)}`}
          >
            {`Version ${index + 1}`}
          </Link>
          <span className="text-caption text-muted-foreground">
            First seen <When none="at an unknown time" value={first_seen_at} />
          </span>
        </li>
      )}
    </CursorList>
  )
}

/** The way to where Claude made it, as far as the archive knows. */
function Origin({
  artifact: { conversation_id, project_id },
}: {
  readonly artifact: ClaudeArtifact
}) {
  if (conversation_id !== null)
    return (
      <PlainLink
        to={`${ARCHIVE}/conversations/${encodeURIComponent(conversation_id)}`}
      >
        Its conversation
      </PlainLink>
    )
  return project_id === null ? (
    <p className="text-body">The archive does not know where it was made.</p>
  ) : (
    <PlainLink to={`${ARCHIVE}/projects/${encodeURIComponent(project_id)}`}>
      Its project
    </PlainLink>
  )
}

function Content({ artifact }: { readonly artifact: ClaudeArtifact }) {
  const chosen = uuidOf(useSearchParams()[0].get("version"))
  const open = chosen ?? artifact.latest_version_id
  return (
    <>
      <Card title="In your archive">
        <Facts>
          <Fact name="Type">{artifact.type ?? "Not known"}</Fact>
          <Fact name="Language">{artifact.language ?? "Not known"}</Fact>
          <Fact name="First seen">
            <When none="Not known" value={artifact.first_seen_at} />
          </Fact>
          <Fact name="At Claude">{upstreamText(artifact.upstream_state)}</Fact>
        </Facts>
        <Origin artifact={artifact} />
      </Card>
      <Card title="Versions">
        <Versions artifact={artifact.artifact_id} open={open} />
      </Card>
      {open === null ? null : (
        <Card title="Text">
          <ArtifactText
            artifact={artifact.artifact_id}
            key={open}
            version={open}
          />
        </Card>
      )}
    </>
  )
}

export function ArtifactPage({ id }: { readonly id: string }) {
  const archive = useClaudeSource()
  const record = useList(
    useCallback(
      (signal: AbortSignal) => archive.artifact(id, signal),
      [archive, id]
    )
  )
  return (
    <RecordPage
      back={{ to: `${ARCHIVE}/artifacts`, label: "All Artifacts" }}
      describe={describeClaudeFailure}
      missing="Your archive has no Artifact at this address."
      noun="Artifact"
      record={record}
      titleOf={artifactTitle}
    >
      {(artifact) => <Content artifact={artifact} />}
    </RecordPage>
  )
}
