export type AiProvider = "chatgpt"

export interface ArchiveMessage {
  readonly contentParts: readonly ArchiveContentPart[]
  readonly id: string
  readonly role: "assistant" | "user"
}

export type ArchiveContentPart =
  | { readonly kind: "attachment"; readonly label: string }
  | { readonly kind: "code"; readonly text: string }
  | { readonly kind: "text"; readonly text: string }

export interface ArchiveConversation {
  readonly id: string
  readonly messages: readonly ArchiveMessage[]
  readonly projectId?: string
  readonly provider: AiProvider
  readonly title: string
}

export interface ArchiveImport {
  readonly completeness: ArchiveCompleteness
  readonly id: string
  readonly outcome: "imported" | "partial"
  readonly provider: AiProvider
}

export interface ArchiveCompleteness {
  readonly gaps: readonly string[]
  readonly status: "complete" | "incomplete"
}

export interface ArchiveProject {
  readonly conversationIds: readonly string[]
  readonly id: string
  readonly provider: AiProvider
  readonly title: string
}

export interface SocialAiArchiveSnapshot {
  readonly integration: "fixture"
  readonly imports: readonly ArchiveImport[]
  readonly conversations: readonly ArchiveConversation[]
  readonly projects: readonly ArchiveProject[]
}

export interface SocialAiArchiveSource {
  read(): Promise<SocialAiArchiveSnapshot>
}

export const fixtureSocialAiArchiveSnapshot: SocialAiArchiveSnapshot = {
  integration: "fixture",
  imports: [
    {
      id: "chatgpt-export-1",
      provider: "chatgpt",
      outcome: "imported",
      completeness: { status: "complete", gaps: [] },
    },
    {
      id: "chatgpt-export-2",
      provider: "chatgpt",
      outcome: "partial",
      completeness: { status: "incomplete", gaps: ["missing_file"] },
    },
  ],
  projects: [
    {
      id: "chatgpt-project-reader",
      provider: "chatgpt",
      title: "Reader design",
      conversationIds: ["chatgpt-conversation-2"],
    },
  ],
  conversations: [
    {
      id: "chatgpt-conversation-1",
      provider: "chatgpt",
      title: "Document import review",
      messages: [
        {
          id: "chatgpt-message-1",
          role: "user",
          contentParts: [{ kind: "text", text: "Show the import result." }],
        },
        {
          id: "chatgpt-message-2",
          role: "assistant",
          contentParts: [
            { kind: "text", text: "The export was preserved." },
            { kind: "code", text: "status = 'imported'" },
            { kind: "attachment", label: "import-manifest.json" },
          ],
        },
      ],
    },
    {
      id: "chatgpt-conversation-2",
      provider: "chatgpt",
      projectId: "chatgpt-project-reader",
      title: "Archive reading surface",
      messages: [
        {
          id: "chatgpt-message-3",
          role: "assistant",
          contentParts: [{ kind: "text", text: "Project conversation." }],
        },
      ],
    },
  ],
}

export function createFixtureSocialAiArchiveSource(
  initial: SocialAiArchiveSnapshot = fixtureSocialAiArchiveSnapshot
): SocialAiArchiveSource {
  return {
    async read() {
      return initial
    },
  }
}

export const fixtureSocialAiArchiveSource = createFixtureSocialAiArchiveSource()
