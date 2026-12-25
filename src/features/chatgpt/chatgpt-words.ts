import type { ArchiveWords } from "@/features/ai-archive/archive-words"

export const CHATGPT_WORDS: ArchiveWords = {
  id: "chatgpt",
  name: "ChatGPT",
  exportNote: "",
  address: "/archives/chatgpt",
  views: ["Conversations", "Projects", "Imports"],
  saidKinds: new Set(["text"]),
  kinds: new Map([
    ["thinking", "Thinking"],
    ["tool_call", "Tool call"],
    ["tool_result", "Tool result"],
    ["context", "Standing instructions"],
    ["image", "Image"],
    ["file", "File"],
    ["attachment", "Attachment"],
    ["unknown", "Unknown block"],
  ]),
  kindNotes: new Map([
    ["attachment", "What the export says about the file, not what is in it."],
  ]),
  acquisitions: new Map([["consumer_export", "Export of ChatGPT"]]),
}
