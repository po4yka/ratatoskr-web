import type { components } from "@/api/generated/schema"
import { capabilitiesWith } from "./github-fixtures"
import { renderLibrary, type Answers } from "./library-fixtures"
import artifactExample from "./platform-examples/claude/artifact.json"
import versionExample from "./platform-examples/claude/artifact-version.json"
import versionsExample from "./platform-examples/claude/artifact-versions.json"
import artifactsExample from "./platform-examples/claude/artifacts.json"
import conversationExample from "./platform-examples/claude/conversation.json"
import conversationsExample from "./platform-examples/claude/conversations.json"
import importsExample from "./platform-examples/claude/imports.json"
import messagesExample from "./platform-examples/claude/messages.json"
import projectExample from "./platform-examples/claude/project.json"
import projectsExample from "./platform-examples/claude/projects.json"

type Schemas = components["schemas"]

// The answers that Platform keeps as examples of the service.
export const artifact: Schemas["ClaudeArtifact"] = artifactExample
export const version: Schemas["ClaudeArtifactVersionDetail"] = versionExample
export const versions: Schemas["ClaudeArtifactVersionPage"] = versionsExample
export const artifacts: Schemas["ClaudeArtifactPage"] = artifactsExample
export const conversation: Schemas["ClaudeConversationDetail"] =
  conversationExample
export const conversations: Schemas["ClaudeConversationPage"] = {
  ...conversationsExample,
  next_cursor: null,
}
export const imports: Schemas["ClaudeImportPage"] = importsExample
export const messages: Schemas["ClaudeMessagePage"] = messagesExample
export const project: Schemas["ClaudeProjectDetail"] = projectExample
export const projects: Schemas["ClaudeProjectPage"] = projectsExample

const API = "GET /v1/claude"
export const claude = {
  artifacts: `${API}/artifacts`,
  artifact: `${API}/artifacts/${artifact.artifact_id}`,
  versions: `${API}/artifacts/${artifact.artifact_id}/versions`,
  version: `${API}/artifacts/${artifact.artifact_id}/versions/${version.version_id}`,
  conversations: `${API}/conversations`,
  conversation: `${API}/conversations/${conversation.source_id}`,
  messages: `${API}/conversations/${conversation.source_id}/messages`,
  imports: `${API}/imports`,
  projects: `${API}/projects`,
  project: `${API}/projects/${project.source_id}`,
}
export const partRoute = (message: string, index: number) =>
  `${claude.messages}/${message}/parts/${index}`
export const analysisOf = (family: string, id: string) =>
  `GET /v1/library/sources/${family}/${id}/analysis`

/** Mount the application in a deployment that has the Claude Archive. */
export const renderClaude = (path: string, answers: Answers = {}) =>
  renderLibrary(`/archives/claude${path}`, {
    "GET /v1/capabilities": () => capabilitiesWith("claude"),
    [claude.artifacts]: () => artifacts,
    [claude.artifact]: () => artifact,
    [claude.versions]: () => versions,
    [claude.version]: () => version,
    [claude.conversations]: () => conversations,
    [claude.conversation]: () => conversation,
    [claude.messages]: () => messages,
    [claude.imports]: () => imports,
    [claude.projects]: () => projects,
    [claude.project]: () => project,
    ...answers,
  })
