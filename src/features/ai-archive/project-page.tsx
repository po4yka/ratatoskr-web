import { useCallback, type ReactNode } from "react"
import { Card } from "@/components/card"
import { Fact, Facts } from "@/components/facts"
import { PlainLink } from "@/components/plain-link"
import { RecordPage } from "@/components/record-page"
import { When } from "@/features/sessions/site-session-group"
import { SourceAnalysis } from "@/features/source-analysis/source-analysis"
import { useList } from "@/lib/use-list"
import type { ArchiveTypes } from "./archive-source"
import { describeArchive, projectTitle, type Archive } from "./archive-words"
import { LongText } from "./long-text"

interface Shown<Types extends ArchiveTypes> {
  readonly archive: Archive<Types>
  readonly project: Types["projectDetail"]
}

function Instructions<Types extends ArchiveTypes>({
  archive: { reads, words },
  project: { source_id, instructions, next_cursor },
}: Shown<Types>) {
  return instructions === null ? (
    <p className="text-body">The project has no instructions.</p>
  ) : (
    <LongText
      describe={describeArchive(words)}
      first={{ text: instructions, next_cursor }}
      load={async (cursor, signal) => {
        const page = await reads.project(source_id, { cursor, signal })
        return { text: page.instructions, next_cursor: page.next_cursor }
      }}
    />
  )
}

function Content<Types extends ArchiveTypes>({
  archive,
  project,
  facts,
}: Shown<Types> & {
  readonly facts?: (project: Types["projectDetail"]) => ReactNode
}) {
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
          <Fact name="First seen">
            <When none="Not known" value={project.first_seen_at} />
          </Fact>
          {facts?.(project)}
        </Facts>
        <PlainLink
          to={`${archive.words.address}?project=${encodeURIComponent(project.source_id)}`}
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
        <Instructions archive={archive} project={project} />
      </Card>
    </>
  )
}

export function ProjectPage<Types extends ArchiveTypes>({
  archive,
  id,
  facts,
}: {
  readonly archive: Archive<Types>
  readonly id: string
  /** More facts, which only this archive has. */
  readonly facts?: (project: Types["projectDetail"]) => ReactNode
}) {
  const { reads, words } = archive
  const record = useList(
    useCallback(
      (signal: AbortSignal) => reads.project(id, { cursor: null, signal }),
      [reads, id]
    )
  )
  return (
    <RecordPage
      back={{ to: `${words.address}/projects`, label: "All projects" }}
      describe={describeArchive(words)}
      missing="Your archive has no project at this address."
      noun="project"
      record={record}
      titleOf={projectTitle}
    >
      {(project) => (
        <Content archive={archive} facts={facts} project={project} />
      )}
    </RecordPage>
  )
}
