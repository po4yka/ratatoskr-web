import type { Gateway, GatewayRequest } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"
import type { CursorPage } from "@/lib/cursor-page"

type Schemas = components["schemas"]
export type ListedPost =
  | Schemas["ThreadsListedPost"]
  | Schemas["InstagramListedPost"]
  | Schemas["XListedPost"]
export type Post =
  Schemas["ThreadsPost"] | Schemas["InstagramPost"] | Schemas["XPost"]
export type Bookmark = NonNullable<Schemas["XPost"]["bookmark"]>
export type DataExport =
  Schemas["ThreadsDataExport"] | Schemas["InstagramDataExport"]

/** A provider whose service also takes and shows data exports. */
export interface ExportProvider {
  /** The name of the service in its routes and in the capability document. */
  readonly id: "threads" | "instagram"
  readonly name: string
}

/** The services have the same routes for posts. Only some fields differ. */
export type Provider =
  ExportProvider | { readonly id: "x"; readonly name: string }

/** The reads of one social archive, all through the one gateway. */
export function socialSource(gateway: Gateway, { id }: Provider) {
  async function read<Answer>(request: GatewayRequest): Promise<Answer> {
    const answer = await gateway.request<Answer>(request)
    // Every route here answers with a body, so none is a failure.
    if (answer === undefined) throw new Error("The answer was empty.")
    return answer
  }
  const page =
    <Item>(name: string) =>
    (cursor: string | null, signal: AbortSignal) =>
      read<CursorPage<Item>>({
        path: `/v1/${id}/${name}`,
        query: cursor === null ? {} : { cursor },
        signal,
      })

  return {
    posts: page<ListedPost>("posts"),
    exports: page<DataExport>("data-exports"),
    post: (source: string, signal: AbortSignal) =>
      read<Post>({
        path: `/v1/${id}/posts/${encodeURIComponent(source)}`,
        signal,
      }),
  }
}

export type SocialSource = ReturnType<typeof socialSource>
