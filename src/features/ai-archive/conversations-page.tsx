import { useCallback, type ReactNode } from "react"
import { useNavigate, useSearchParams } from "react-router"
import { CursorList } from "@/components/cursor-list"
import { Entry } from "@/components/entry"
import { LoadedSelect } from "@/components/loaded-select"
import { When } from "@/features/sessions/site-session-group"
import { useCursorList } from "@/lib/use-cursor-list"
import { useList } from "@/lib/use-list"
import { uuidOf } from "@/lib/uuid"
import type { ArchiveTypes } from "./archive-source"
import { ArchiveView } from "./archive-view"
import {
  conversationTitle,
  describeArchive,
  type Archive,
} from "./archive-words"
import { useTakesUploads } from "./use-takes-uploads"

export function ConversationsPage<Types extends ArchiveTypes>({
  archive: { reads, words },
  note,
}: {
  readonly archive: Archive<Types>
  /** What this archive alone knows about an entry. */
  readonly note?: (conversation: Types["conversation"]) => ReactNode
}) {
  const { name, address } = words
  const navigate = useNavigate()
  const way = useTakesUploads(words)
    ? `Send an export of ${name} on the page Imports, or let the Export Agent on your computer bring it.`
    : `The Export Agent on your computer brings the exports of ${name}.`
  const project = uuidOf(useSearchParams()[0].get("project"))
  const projects = useList(reads.projectChoices)
  // Without any project there is nothing to choose.
  const hasChoice =
    project !== null ||
    projects.hasFailed ||
    (projects.value?.items.length ?? 0) > 0
  const list = useCursorList(
    useCallback(
      (cursor: string | null, signal: AbortSignal) =>
        reads.conversations(project, { cursor, signal }),
      [reads, project]
    )
  )
  return (
    <ArchiveView view="Conversations" words={words}>
      {hasChoice ? (
        <div className="flex flex-wrap items-end gap-3">
          <LoadedSelect
            any="In any project or in none"
            label="Project"
            list={projects}
            noun="project"
            onChange={(next) =>
              void navigate(
                next === null ? address : `${address}?project=${next}`
              )
            }
            value={project}
          />
        </div>
      ) : null}
      <CursorList
        describe={(failure) =>
          describeArchive(words)(failure, "The conversations could not load.")
        }
        empty={
          project === null
            ? `Your archive has no conversation yet. ${way}`
            : "The archive has no conversation of this project."
        }
        label="Conversations"
        list={list}
      >
        {(conversation) => (
          <Entry
            key={conversation.source_id}
            title={conversationTitle(conversation)}
            to={`${address}/conversations/${encodeURIComponent(conversation.source_id)}`}
          >
            <p className="text-caption text-muted-foreground">
              Last changed{" "}
              <When none="at an unknown time" value={conversation.updated_at} />
            </p>
            {note?.(conversation)}
          </Entry>
        )}
      </CursorList>
    </ArchiveView>
  )
}
