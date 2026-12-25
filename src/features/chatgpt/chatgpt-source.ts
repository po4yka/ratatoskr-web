import type { components } from "@/api/generated/schema"

type Schemas = components["schemas"]

/** The records of the ChatGPT Archive. It has no Artifacts. */
export interface ChatGptTypes {
  conversation: Schemas["ChatGptConversation"]
  conversationDetail: Schemas["ChatGptConversationDetail"]
  project: Schemas["ChatGptProject"]
  projectDetail: Schemas["ChatGptProjectDetail"]
  import: Schemas["ChatGptImport"]
}
