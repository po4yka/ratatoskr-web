import type { components } from "@/api/generated/schema"
import { capabilitiesWith } from "./github-fixtures"
import { renderLibrary, type Answers } from "./library-fixtures"
import conversationExample from "./platform-examples/chatgpt/conversation.json"
import conversationsExample from "./platform-examples/chatgpt/conversations.json"
import importsExample from "./platform-examples/chatgpt/imports.json"
import messagesExample from "./platform-examples/chatgpt/messages.json"
import projectExample from "./platform-examples/chatgpt/project.json"
import projectsExample from "./platform-examples/chatgpt/projects.json"

type Schemas = components["schemas"]

// The answers that Platform keeps as examples of the service.
export const conversation: Schemas["ChatGptConversationDetail"] =
  conversationExample
export const conversations: Schemas["ChatGptConversationPage"] =
  conversationsExample
export const imports: Schemas["ChatGptImportPage"] = {
  ...importsExample,
  // The reports have different counts, and the type of the file mixes them.
  items: importsExample.items.map(({ completeness, ...item }) => ({
    ...item,
    completeness: {
      ...completeness,
      counts: Object.fromEntries(
        Object.entries(completeness.counts).flatMap(([name, count]) =>
          count === undefined ? [] : [[name, count]]
        )
      ),
    },
  })),
}
export const messages: Schemas["ChatGptMessagePage"] = messagesExample
export const project: Schemas["ChatGptProjectDetail"] = projectExample
export const projects: Schemas["ChatGptProjectPage"] = projectsExample

const API = "GET /v1/chatgpt"
export const chatgpt = {
  conversations: `${API}/conversations`,
  conversation: `${API}/conversations/${conversation.source_id}`,
  messages: `${API}/conversations/${conversation.source_id}/messages`,
  imports: `${API}/imports`,
  projects: `${API}/projects`,
  project: `${API}/projects/${project.source_id}`,
}

/** Mount the application in a deployment that has the ChatGPT Archive. */
export const renderChatGpt = (path: string, answers: Answers = {}) =>
  renderLibrary(`/archives/chatgpt${path}`, {
    "GET /v1/capabilities": () => capabilitiesWith("chatgpt"),
    [chatgpt.conversations]: () => conversations,
    [chatgpt.conversation]: () => conversation,
    [chatgpt.messages]: () => messages,
    [chatgpt.imports]: () => imports,
    [chatgpt.projects]: () => projects,
    [chatgpt.project]: () => project,
    ...answers,
  })
