import { useCallback } from "react"
import { Card } from "@/components/card"
import { Fact, Facts } from "@/components/facts"
import { RecordPage } from "@/components/record-page"
import { When } from "@/features/sessions/site-session-group"
import { SourceAnalysis } from "@/features/source-analysis/source-analysis"
import { useList } from "@/lib/use-list"
import { PlainLink } from "@/components/plain-link"
import type { ClaudeConversationDetail } from "./claude-source"
import {
  ARCHIVE,
  conversationTitle,
  describeClaudeFailure,
  upstreamText,
} from "./claude-words"
import { Messages } from "./messages"
import { useClaudeSource } from "./use-claude-source"

function Content({
  conversation: {
    source_id,
    project_id,
    created_at,
    updated_at,
    message_count,
    upstream_state,
  },
}: {
  readonly conversation: ClaudeConversationDetail
}) {
  const id = encodeURIComponent(source_id)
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
            {message_count.toLocaleString()}
          </Fact>
          <Fact name="At Claude">{upstreamText(upstream_state)}</Fact>
        </Facts>
        {project_id === null ? (
          <p className="text-body">The archive knows no project of it.</p>
        ) : (
          <PlainLink
            to={`${ARCHIVE}/projects/${encodeURIComponent(project_id)}`}
          >
            Its project
          </PlainLink>
        )}
        <PlainLink to={`${ARCHIVE}/artifacts?conversation=${id}`}>
          Its Artifacts
        </PlainLink>
      </Card>
      <Card title="Analysis">
        <SourceAnalysis family="ai_archive_conversation" sourceId={source_id} />
      </Card>
      <h2 className="text-heading-sm font-semibold">Messages</h2>
      <Messages source={source_id} />
    </>
  )
}

export function ConversationPage({ id }: { readonly id: string }) {
  const archive = useClaudeSource()
  const record = useList(
    useCallback(
      (signal: AbortSignal) => archive.conversation(id, signal),
      [archive, id]
    )
  )
  return (
    <RecordPage
      back={{ to: ARCHIVE, label: "All conversations" }}
      describe={describeClaudeFailure}
      missing="Your archive has no conversation at this address."
      noun="conversation"
      record={record}
      titleOf={conversationTitle}
    >
      {(conversation) => <Content conversation={conversation} />}
    </RecordPage>
  )
}
