import { useMemo } from "react"
import { useGateway } from "@/api/gateway/context"
import { ArchivePage } from "@/features/ai-archive/archive-page"
import {
  archiveReader,
  archiveSource,
} from "@/features/ai-archive/archive-source"
import type { Archive } from "@/features/ai-archive/archive-words"
import { ConversationPage } from "@/features/ai-archive/conversation-page"
import { ConversationsPage } from "@/features/ai-archive/conversations-page"
import { ImportsPage } from "@/features/ai-archive/imports-page"
import { ProjectPage } from "@/features/ai-archive/project-page"
import { ProjectsPage } from "@/features/ai-archive/projects-page"
import type { ChatGptTypes } from "./chatgpt-source"
import { CHATGPT_WORDS } from "./chatgpt-words"

const NO_PROJECTS =
  "An export of ChatGPT has no list of projects, so there is nothing to show here."

/** Each run of the import has its own entry, with the archive in common. */
function repeated(
  { archive_id }: ChatGptTypes["import"],
  loaded: readonly ChatGptTypes["import"][]
) {
  const runs = loaded.filter((other) => other.archive_id === archive_id)
  return runs.length < 2 ? null : (
    <p className="text-body">This archive was imported more than once.</p>
  )
}

const listsOf = (archive: Archive<ChatGptTypes>) =>
  new Map([
    ["conversations", <ConversationsPage archive={archive} />],
    ["projects", <ProjectsPage archive={archive} empty={NO_PROJECTS} />],
    ["imports", <ImportsPage archive={archive} note={repeated} />],
  ])

// Nothing of one record may stay for the next one, so each has its key.
const recordsOf = (archive: Archive<ChatGptTypes>) =>
  new Map([
    [
      "conversations",
      (id: string) => (
        <ConversationPage
          archive={archive}
          id={id}
          key={id}
          shown={({ current_message_id }) => current_message_id}
        />
      ),
    ],
    [
      "projects",
      (id: string) => <ProjectPage archive={archive} id={id} key={id} />,
    ],
  ])

export default function ChatGptPage() {
  const gateway = useGateway()
  const archive = useMemo(
    () => ({
      reads: archiveSource<ChatGptTypes>(archiveReader(gateway, "chatgpt")),
      words: CHATGPT_WORDS,
    }),
    [gateway]
  )
  return (
    <ArchivePage
      lists={listsOf(archive)}
      records={recordsOf(archive)}
      words={CHATGPT_WORDS}
    />
  )
}
