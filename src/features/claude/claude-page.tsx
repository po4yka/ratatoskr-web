import { useMemo } from "react"
import { Fact } from "@/components/facts"
import { PlainLink } from "@/components/plain-link"
import { ArchivePage } from "@/features/ai-archive/archive-page"
import type { Archive } from "@/features/ai-archive/archive-words"
import { ConversationPage } from "@/features/ai-archive/conversation-page"
import { ConversationsPage } from "@/features/ai-archive/conversations-page"
import { ImportsPage } from "@/features/ai-archive/imports-page"
import { ProjectPage } from "@/features/ai-archive/project-page"
import { ProjectsPage } from "@/features/ai-archive/projects-page"
import { ArtifactPage } from "./artifact-page"
import { ArtifactsPage } from "./artifacts-page"
import type { ClaudeTypes } from "./claude-source"
import { ARCHIVE, CLAUDE_WORDS, upstreamText } from "./claude-words"
import { UpstreamNote } from "./upstream-note"
import { useClaudeSource } from "./use-claude-source"

const upstreamNote = ({ upstream_state }: { upstream_state: string }) => (
  <UpstreamNote state={upstream_state} />
)
const upstreamFact = ({ upstream_state }: { upstream_state: string }) => (
  <Fact name="At Claude">{upstreamText(upstream_state)}</Fact>
)

function unconfirmed({ completeness }: ClaudeTypes["import"]) {
  const names = completeness?.unconfirmed_part_names ?? []
  return names.length === 0 ? null : (
    <p className="text-body break-words">
      {`Files of the export that are not proven to have arrived: ${names.join(", ")}.`}
    </p>
  )
}

const listsOf = (archive: Archive<ClaudeTypes>) =>
  new Map([
    [
      "conversations",
      <ConversationsPage archive={archive} note={upstreamNote} />,
    ],
    [
      "projects",
      <ProjectsPage
        archive={archive}
        empty="Your archive has no project yet."
        note={upstreamNote}
      />,
    ],
    ["artifacts", <ArtifactsPage />],
    ["imports", <ImportsPage archive={archive} note={unconfirmed} />],
  ])

// Nothing of one record may stay for the next one, so each has its key.
const recordsOf = (archive: Archive<ClaudeTypes>) =>
  new Map([
    [
      "conversations",
      (id: string) => (
        <ConversationPage
          archive={archive}
          facts={upstreamFact}
          id={id}
          key={id}
          ways={({ source_id }) => (
            <PlainLink
              to={`${ARCHIVE}/artifacts?conversation=${encodeURIComponent(source_id)}`}
            >
              Its Artifacts
            </PlainLink>
          )}
        />
      ),
    ],
    [
      "projects",
      (id: string) => (
        <ProjectPage
          archive={archive}
          facts={(project) => (
            <>
              <Fact name="Knowledge documents">
                {project.document_count.toLocaleString()}
              </Fact>
              {upstreamFact(project)}
            </>
          )}
          id={id}
          key={id}
        />
      ),
    ],
    ["artifacts", (id: string) => <ArtifactPage id={id} key={id} />],
  ])

export default function ClaudePage() {
  const reads = useClaudeSource()
  const archive = useMemo(() => ({ reads, words: CLAUDE_WORDS }), [reads])
  return (
    <ArchivePage
      lists={listsOf(archive)}
      records={recordsOf(archive)}
      words={CLAUDE_WORDS}
    />
  )
}
