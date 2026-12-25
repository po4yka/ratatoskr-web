import type { Gateway, GatewayRequest } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"
import type { CursorPage } from "@/lib/cursor-page"

type Schemas = components["schemas"]
export type ClaudeArtifact = Schemas["ClaudeArtifact"]
export type ClaudeArtifactVersion = Schemas["ClaudeArtifactVersion"]
export type ClaudeArtifactText = Schemas["ClaudeArtifactVersionDetail"]
export type ClaudeConversation = Schemas["ClaudeConversation"]
export type ClaudeConversationDetail = Schemas["ClaudeConversationDetail"]
export type ClaudeImport = Schemas["ClaudeImport"]
export type ClaudeMessage = Schemas["ClaudeMessage"]
export type ClaudeMessagePart = Schemas["ClaudeMessagePart"]
export type ClaudeProject = Schemas["ClaudeProject"]
export type ClaudeProjectDetail = Schemas["ClaudeProjectDetail"]

const API = "/v1/claude"
const LARGEST_PAGE = 100

/** Where a page of a listing or of a text begins, and how to give it up. */
export interface Place {
  readonly cursor: string | null
  readonly signal: AbortSignal
}

/** The reads of the Claude Archive, all through the one gateway. */
export function claudeSource(gateway: Gateway) {
  async function read<Answer>(request: GatewayRequest): Promise<Answer> {
    const answer = await gateway.request<Answer>(request)
    // Every route here answers with a body, so none is a failure.
    if (answer === undefined) throw new Error("The answer was empty.")
    return answer
  }
  const record = <Answer>(
    path: string,
    { cursor, signal, filter }: Place & { filter?: Record<string, string> }
  ) =>
    read<Answer>({
      path: `${API}/${path}`,
      query: { ...filter, ...(cursor === null ? {} : { cursor }) },
      signal,
    })
  const page = <Item>(
    path: string,
    place: Place & { filter?: Record<string, string> }
  ) => record<CursorPage<Item>>(path, place)
  const first = (signal: AbortSignal): Place => ({ cursor: null, signal })
  const id = encodeURIComponent

  return {
    conversations: (project: string | null, place: Place) =>
      page<ClaudeConversation>("conversations", {
        ...place,
        filter: project === null ? {} : { project_id: project },
      }),
    conversation: (source: string, signal: AbortSignal) =>
      record<ClaudeConversationDetail>(
        `conversations/${id(source)}`,
        first(signal)
      ),
    messages: (source: string, place: Place) =>
      page<ClaudeMessage>(`conversations/${id(source)}/messages`, place),
    part: (
      at: { source: string; message: string; index: number },
      place: Place
    ) =>
      record<ClaudeMessagePart>(
        `conversations/${id(at.source)}/messages/${id(at.message)}/parts/${at.index}`,
        place
      ),
    projects: (place: Place) => page<ClaudeProject>("projects", place),
    /** As many projects as one page can have, for the filter. */
    projectChoices: async (signal: AbortSignal) => {
      const { items } = await read<CursorPage<ClaudeProject>>({
        path: `${API}/projects`,
        query: { limit: LARGEST_PAGE },
        signal,
      })
      return {
        items: items.map(({ source_id, title }) => ({
          id: source_id,
          name: title ?? "Untitled project",
        })),
      }
    },
    project: (source: string, place: Place) =>
      record<ClaudeProjectDetail>(`projects/${id(source)}`, place),
    artifacts: (conversation: string | null, place: Place) =>
      page<ClaudeArtifact>("artifacts", {
        ...place,
        filter: conversation === null ? {} : { conversation_id: conversation },
      }),
    artifact: (artifact: string, signal: AbortSignal) =>
      record<ClaudeArtifact>(`artifacts/${id(artifact)}`, first(signal)),
    versions: (artifact: string, place: Place) =>
      page<ClaudeArtifactVersion>(`artifacts/${id(artifact)}/versions`, place),
    version: (at: { artifact: string; version: string }, place: Place) =>
      record<ClaudeArtifactText>(
        `artifacts/${id(at.artifact)}/versions/${id(at.version)}`,
        place
      ),
    imports: (place: Place) => page<ClaudeImport>("imports", place),
  }
}

export type ClaudeSource = ReturnType<typeof claudeSource>
