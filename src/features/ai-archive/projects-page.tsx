import { useCallback, type ReactNode } from "react"
import { CursorList } from "@/components/cursor-list"
import { Entry } from "@/components/entry"
import { useCursorList } from "@/lib/use-cursor-list"
import type { ArchiveTypes } from "./archive-source"
import { ArchiveView } from "./archive-view"
import { describeArchive, projectTitle, type Archive } from "./archive-words"

export function ProjectsPage<Types extends ArchiveTypes>({
  archive: { reads, words },
  empty,
  note,
}: {
  readonly archive: Archive<Types>
  readonly empty: string
  /** What this archive alone knows about an entry. */
  readonly note?: (project: Types["project"]) => ReactNode
}) {
  const list = useCursorList(
    useCallback(
      (cursor: string | null, signal: AbortSignal) =>
        reads.projects({ cursor, signal }),
      [reads]
    )
  )
  return (
    <ArchiveView view="Projects" words={words}>
      <CursorList
        describe={(failure) =>
          describeArchive(words)(failure, "The projects could not load.")
        }
        empty={empty}
        label="Projects"
        list={list}
      >
        {(project) => (
          <Entry
            key={project.source_id}
            title={projectTitle(project)}
            to={`${words.address}/projects/${encodeURIComponent(project.source_id)}`}
          >
            {project.description === null ? null : (
              <p className="text-body break-words">{project.description}</p>
            )}
            {note?.(project)}
          </Entry>
        )}
      </CursorList>
    </ArchiveView>
  )
}
