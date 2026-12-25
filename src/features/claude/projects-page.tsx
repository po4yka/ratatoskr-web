import { useCallback } from "react"
import { Card } from "@/components/card"
import { CursorList } from "@/components/cursor-list"
import { Fact, Facts } from "@/components/facts"
import { RecordPage } from "@/components/record-page"
import { When } from "@/features/sessions/site-session-group"
import { SourceAnalysis } from "@/features/source-analysis/source-analysis"
import { useCursorList } from "@/lib/use-cursor-list"
import { useList } from "@/lib/use-list"
import { Entry } from "@/components/entry"
import { PlainLink } from "@/components/plain-link"
import { ArchiveView, UpstreamNote } from "./archive-view"
import type { ClaudeProjectDetail } from "./claude-source"
import {
  ARCHIVE,
  describeClaudeFailure,
  projectTitle,
  upstreamText,
} from "./claude-words"
import { LongText } from "./long-text"
import { useClaudeSource } from "./use-claude-source"

const describe = (failure: unknown) =>
  describeClaudeFailure(failure, "The projects could not load.")

export function ProjectsPage() {
  const archive = useClaudeSource()
  const list = useCursorList(
    useCallback(
      (cursor: string | null, signal: AbortSignal) =>
        archive.projects({ cursor, signal }),
      [archive]
    )
  )
  return (
    <ArchiveView view="Projects">
      <CursorList
        describe={describe}
        empty="Your archive has no project yet."
        label="Projects"
        list={list}
      >
        {(project) => (
          <Entry
            key={project.source_id}
            title={projectTitle(project)}
            to={`${ARCHIVE}/projects/${encodeURIComponent(project.source_id)}`}
          >
            {project.description === null ? null : (
              <p className="text-body break-words">{project.description}</p>
            )}
            <UpstreamNote state={project.upstream_state} />
          </Entry>
        )}
      </CursorList>
    </ArchiveView>
  )
}

function Instructions({ project }: { readonly project: ClaudeProjectDetail }) {
  const archive = useClaudeSource()
  const { source_id, instructions, next_cursor } = project
  return instructions === null ? (
    <p className="text-body">The project has no instructions.</p>
  ) : (
    <LongText
      first={{ text: instructions, next_cursor }}
      load={async (cursor, signal) => {
        const page = await archive.project(source_id, { cursor, signal })
        return { text: page.instructions, next_cursor: page.next_cursor }
      }}
    />
  )
}

function Content({ project }: { readonly project: ClaudeProjectDetail }) {
  return (
    <>
      {project.description === null ? null : (
        <p className="text-body break-words">{project.description}</p>
      )}
      <Card title="In your archive">
        <Facts>
          <Fact name="Conversations">
            {project.conversation_count.toLocaleString()}
          </Fact>
          <Fact name="Knowledge documents">
            {project.document_count.toLocaleString()}
          </Fact>
          <Fact name="First seen">
            <When none="Not known" value={project.first_seen_at} />
          </Fact>
          <Fact name="At Claude">{upstreamText(project.upstream_state)}</Fact>
        </Facts>
        <PlainLink
          to={`${ARCHIVE}?project=${encodeURIComponent(project.source_id)}`}
        >
          Its conversations
        </PlainLink>
      </Card>
      <Card title="Analysis">
        <SourceAnalysis
          family="ai_archive_project"
          sourceId={project.source_id}
        />
      </Card>
      <Card title="Instructions">
        <Instructions project={project} />
      </Card>
    </>
  )
}

export function ProjectPage({ id }: { readonly id: string }) {
  const archive = useClaudeSource()
  const record = useList(
    useCallback(
      (signal: AbortSignal) => archive.project(id, { cursor: null, signal }),
      [archive, id]
    )
  )
  return (
    <RecordPage
      back={{ to: `${ARCHIVE}/projects`, label: "All projects" }}
      describe={describeClaudeFailure}
      missing="Your archive has no project at this address."
      noun="project"
      record={record}
      titleOf={projectTitle}
    >
      {(project) => <Content project={project} />}
    </RecordPage>
  )
}
