import { useCallback } from "react"
import { useNavigate, useSearchParams } from "react-router"
import { CursorList } from "@/components/cursor-list"
import { LoadedSelect } from "@/components/loaded-select"
import { When } from "@/features/sessions/site-session-group"
import { useCursorList } from "@/lib/use-cursor-list"
import { useList } from "@/lib/use-list"
import { uuidOf } from "@/lib/uuid"
import { Entry } from "@/components/entry"
import { ArchiveView, UpstreamNote } from "./archive-view"
import {
  ARCHIVE,
  conversationTitle,
  describeClaudeFailure,
} from "./claude-words"
import { useClaudeSource } from "./use-claude-source"

const EMPTY =
  "Your archive has no conversation yet. The Export Agent on your computer brings the exports of Claude."

const describe = (failure: unknown) =>
  describeClaudeFailure(failure, "The conversations could not load.")

export function ConversationsPage() {
  const archive = useClaudeSource()
  const navigate = useNavigate()
  const project = uuidOf(useSearchParams()[0].get("project"))
  const projects = useList(archive.projectChoices)
  const list = useCursorList(
    useCallback(
      (cursor: string | null, signal: AbortSignal) =>
        archive.conversations(project, { cursor, signal }),
      [archive, project]
    )
  )
  return (
    <ArchiveView view="Conversations">
      <div className="flex flex-wrap items-end gap-3">
        <LoadedSelect
          any="In any project or in none"
          label="Project"
          list={projects}
          noun="project"
          onChange={(next) =>
            void navigate(
              next === null ? ARCHIVE : `${ARCHIVE}?project=${next}`
            )
          }
          value={project}
        />
      </div>
      <CursorList
        describe={describe}
        empty={
          project === null
            ? EMPTY
            : "The archive has no conversation of this project."
        }
        label="Conversations"
        list={list}
      >
        {(conversation) => (
          <Entry
            key={conversation.source_id}
            title={conversationTitle(conversation)}
            to={`${ARCHIVE}/conversations/${encodeURIComponent(conversation.source_id)}`}
          >
            <p className="text-caption text-muted-foreground">
              Last changed{" "}
              <When none="at an unknown time" value={conversation.updated_at} />
            </p>
            <UpstreamNote state={conversation.upstream_state} />
          </Entry>
        )}
      </CursorList>
    </ArchiveView>
  )
}
