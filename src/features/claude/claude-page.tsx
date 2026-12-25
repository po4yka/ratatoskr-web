import { useParams } from "react-router"
import { PlainLink } from "@/components/plain-link"
import { ArtifactPage } from "./artifact-page"
import { ArtifactsPage } from "./artifacts-page"
import { ARCHIVE } from "./claude-words"
import { ConversationPage } from "./conversation-page"
import { ConversationsPage } from "./conversations-page"
import { ImportsPage } from "./imports-page"
import { ProjectPage, ProjectsPage } from "./projects-page"

const LISTS = new Map([
  ["conversations", <ConversationsPage />],
  ["projects", <ProjectsPage />],
  ["artifacts", <ArtifactsPage />],
  ["imports", <ImportsPage />],
])
// Nothing of one record may stay for the next one, so each has its key.
const RECORDS = new Map([
  ["conversations", (id: string) => <ConversationPage id={id} key={id} />],
  ["projects", (id: string) => <ProjectPage id={id} key={id} />],
  ["artifacts", (id: string) => <ArtifactPage id={id} key={id} />],
])

function NoSuchPage() {
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-heading-sm font-semibold">
        No such page in the Claude archive
      </h1>
      <PlainLink to={ARCHIVE}>All conversations</PlainLink>
    </section>
  )
}

/** `/archives/claude/<view>`, and `/archives/claude/<view>/<id>` for a record. */
export default function ClaudePage() {
  const { view = "conversations", itemId } = useParams()
  const page =
    itemId === undefined ? LISTS.get(view) : RECORDS.get(view)?.(itemId)
  return page ?? <NoSuchPage />
}
