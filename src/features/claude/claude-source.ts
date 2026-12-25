import type { Gateway } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"
import {
  archiveReader,
  archiveSource,
  type Place,
} from "@/features/ai-archive/archive-source"

type Schemas = components["schemas"]
export type ClaudeArtifact = Schemas["ClaudeArtifact"]
export type ClaudeArtifactVersion = Schemas["ClaudeArtifactVersion"]
export type ClaudeArtifactText = Schemas["ClaudeArtifactVersionDetail"]

export interface ClaudeTypes {
  conversation: Schemas["ClaudeConversation"]
  conversationDetail: Schemas["ClaudeConversationDetail"]
  project: Schemas["ClaudeProject"]
  projectDetail: Schemas["ClaudeProjectDetail"]
  import: Schemas["ClaudeImport"]
}

/** The reads of the Claude Archive. Only it has Artifacts. */
export function claudeSource(gateway: Gateway) {
  const reader = archiveReader(gateway, "claude")
  const { record, page } = reader
  const id = encodeURIComponent
  return {
    ...archiveSource<ClaudeTypes>(reader),
    artifacts: (conversation: string | null, place: Place) =>
      page<ClaudeArtifact>("artifacts", {
        ...place,
        filter: conversation === null ? {} : { conversation_id: conversation },
      }),
    artifact: (artifact: string, signal: AbortSignal) =>
      record<ClaudeArtifact>(`artifacts/${id(artifact)}`, {
        cursor: null,
        signal,
      }),
    versions: (artifact: string, place: Place) =>
      page<ClaudeArtifactVersion>(`artifacts/${id(artifact)}/versions`, place),
    version: (at: { artifact: string; version: string }, place: Place) =>
      record<ClaudeArtifactText>(
        `artifacts/${id(at.artifact)}/versions/${id(at.version)}`,
        place
      ),
  }
}

export type ClaudeSource = ReturnType<typeof claudeSource>
