import type { Gateway, GatewayRequest } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"
import type { CursorPage } from "@/lib/cursor-page"

type Schemas = components["schemas"]
export type ArchiveMessage =
  Schemas["ClaudeMessage"] | Schemas["ChatGptMessage"]
export type ArchiveMessagePart =
  Schemas["ClaudeMessagePart"] | Schemas["ChatGptMessagePart"]

/** The records that both archives have. Each archive names its own types. */
export interface ArchiveTypes {
  conversation: Schemas["ClaudeConversation"] | Schemas["ChatGptConversation"]
  conversationDetail:
    Schemas["ClaudeConversationDetail"] | Schemas["ChatGptConversationDetail"]
  project: Schemas["ClaudeProject"] | Schemas["ChatGptProject"]
  projectDetail:
    Schemas["ClaudeProjectDetail"] | Schemas["ChatGptProjectDetail"]
  import: Schemas["ClaudeImport"] | Schemas["ChatGptImport"]
}

const LARGEST_PAGE = 100

/** Where a page of a listing or of a text begins, and how to give it up. */
export interface Place {
  readonly cursor: string | null
  readonly signal: AbortSignal
}

type Filtered = Place & { readonly filter?: Record<string, string | number> }

/** Reads below `/v1/<service>`, all through the one gateway. */
export function archiveReader(gateway: Gateway, service: string) {
  async function record<Answer>(
    path: string,
    { cursor, signal, filter }: Filtered
  ): Promise<Answer> {
    const request: GatewayRequest = {
      path: `/v1/${service}/${path}`,
      query: { ...filter, ...(cursor === null ? {} : { cursor }) },
      signal,
    }
    const answer = await gateway.request<Answer>(request)
    // Every route here answers with a body, so none is a failure.
    if (answer === undefined) throw new Error("The answer was empty.")
    return answer
  }
  return {
    record,
    page: <Item>(path: string, place: Filtered) =>
      record<CursorPage<Item>>(path, place),
  }
}

const id = encodeURIComponent

/** The reads that both archives have. */
export function archiveSource<Types extends ArchiveTypes>({
  record,
  page,
}: ReturnType<typeof archiveReader>) {
  return {
    conversations: (project: string | null, place: Place) =>
      page<Types["conversation"]>("conversations", {
        ...place,
        filter: project === null ? {} : { project_id: project },
      }),
    conversation: (source: string, signal: AbortSignal) =>
      record<Types["conversationDetail"]>(`conversations/${id(source)}`, {
        cursor: null,
        signal,
      }),
    messages: (source: string, place: Place) =>
      page<ArchiveMessage>(`conversations/${id(source)}/messages`, place),
    part: (
      at: { source: string; message: string; index: number },
      place: Place
    ) =>
      record<ArchiveMessagePart>(
        `conversations/${id(at.source)}/messages/${id(at.message)}/parts/${at.index}`,
        place
      ),
    projects: (place: Place) => page<Types["project"]>("projects", place),
    /** As many projects as one page can have, for the filter. */
    projectChoices: async (signal: AbortSignal) => {
      const { items } = await page<Types["project"]>("projects", {
        cursor: null,
        signal,
        filter: { limit: LARGEST_PAGE },
      })
      return {
        items: items.map(({ source_id, title }) => ({
          id: source_id,
          name: title ?? "Untitled project",
        })),
      }
    },
    project: (source: string, place: Place) =>
      record<Types["projectDetail"]>(`projects/${id(source)}`, place),
    imports: (place: Place) => page<Types["import"]>("imports", place),
  }
}

export type ArchiveReads<Types extends ArchiveTypes = ArchiveTypes> =
  ReturnType<typeof archiveSource<Types>>
