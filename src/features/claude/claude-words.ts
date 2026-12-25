import {
  describeArchive,
  type ArchiveWords,
} from "@/features/ai-archive/archive-words"
import { wordsFor } from "@/lib/words"

export const ARCHIVE = "/archives/claude"

export const CLAUDE_WORDS: ArchiveWords = {
  id: "claude",
  name: "Claude",
  exportNote:
    " When Claude gives you several files, send each one: each is an import of its own.",
  address: ARCHIVE,
  views: ["Conversations", "Projects", "Artifacts", "Imports"],
  saidKinds: new Set(["text", "markdown"]),
  kinds: new Map([
    ["thinking", "Thinking"],
    ["tool_call", "Tool call"],
    ["tool_result", "Tool result"],
    ["image", "Image"],
    ["document", "Document"],
    ["attachment", "Attachment"],
    ["file", "File"],
    ["citation", "Citation"],
    ["injected_prompt", "Inserted prompt"],
    ["code", "Code"],
    ["artifact", "Artifact"],
    ["unknown", "Unknown block"],
  ]),
  kindNotes: new Map(),
  acquisitions: new Map([["consumer_export", "Export of Claude"]]),
}

/** One sentence for a failed read of the Claude Archive. */
export const describeClaudeFailure = describeArchive(CLAUDE_WORDS)

const UPSTREAM = new Map([
  ["present", "There in the latest export"],
  ["missing_from_latest_snapshot", "Not in the latest export"],
  ["explicitly_deleted", "Deleted at Claude"],
  ["access_lost", "No access at Claude any more"],
  ["unknown", "Not known"],
])

/** What the archive knows about the record at Claude. */
export const upstreamText = (state: string) => wordsFor(UPSTREAM, state)

export const artifactTitle = ({ title }: { readonly title: string | null }) =>
  title ?? "Untitled Artifact"
