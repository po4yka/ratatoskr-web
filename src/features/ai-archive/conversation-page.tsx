import { useCallback, type ReactNode } from "react"
import { Card } from "@/components/card"
import { Fact, Facts } from "@/components/facts"
import { PlainLink } from "@/components/plain-link"
import { RecordPage } from "@/components/record-page"
import { When } from "@/features/sessions/site-session-group"
import { SourceAnalysis } from "@/features/source-analysis/source-analysis"
import { useList } from "@/lib/use-list"
import type { ArchiveTypes } from "./archive-source"
import {
  conversationTitle,
  describeArchive,
  type Archive,
} from "./archive-words"
import { Messages } from "./messages"

interface Extras<Types extends ArchiveTypes> {
  /** More facts and more ways, which only this archive has. */
  readonly facts?: (conversation: Types["conversationDetail"]) => ReactNode
  readonly ways?: (conversation: Types["conversationDetail"]) => ReactNode
  /** The last message of the branch that the provider showed. */
  readonly shown?: (conversation: Types["conversationDetail"]) => string | null
}

function Content<Types extends ArchiveTypes>({
  archive,
  conversation,
  facts,
  ways,
  shown,
}: Extras<Types> & {
  readonly archive: Archive<Types>
  readonly conversation: Types["conversationDetail"]
}) {
  const { source_id, project_id, created_at, updated_at } = conversation
  return (
    <>
      <Card title="In your archive">
        <Facts>
          <Fact name="Began">
            <When none="Not known" value={created_at} />
          </Fact>
          <Fact name="Last changed">
            <When none="Not known" value={updated_at} />
          </Fact>
          <Fact name="Messages in all branches">
            {conversation.message_count.toLocaleString()}
          </Fact>
          {facts?.(conversation)}
        </Facts>
        {project_id === null ? (
          <p className="text-body">The archive knows no project of it.</p>
        ) : (
          <PlainLink
            to={`${archive.words.address}/projects/${encodeURIComponent(project_id)}`}
          >
            Its project
          </PlainLink>
        )}
        {ways?.(conversation)}
      </Card>
      <Card title="Analysis">
        <SourceAnalysis family="ai_archive_conversation" sourceId={source_id} />
      </Card>
      <h2 className="text-heading-sm font-semibold">Messages</h2>
      <Messages
        archive={archive}
        shown={shown?.(conversation) ?? null}
        source={source_id}
      />
    </>
  )
}

export function ConversationPage<Types extends ArchiveTypes>({
  archive,
  id,
  ...extras
}: Extras<Types> & {
  readonly archive: Archive<Types>
  readonly id: string
}) {
  const { reads, words } = archive
  const record = useList(
    useCallback(
      (signal: AbortSignal) => reads.conversation(id, signal),
      [reads, id]
    )
  )
  return (
    <RecordPage
      back={{ to: words.address, label: "All conversations" }}
      describe={describeArchive(words)}
      missing="Your archive has no conversation at this address."
      noun="conversation"
      record={record}
      titleOf={conversationTitle}
    >
      {(conversation) => (
        <Content archive={archive} conversation={conversation} {...extras} />
      )}
    </RecordPage>
  )
}
