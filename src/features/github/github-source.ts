import type { Gateway, GatewayRequest } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"
import type { CursorPage } from "@/lib/cursor-page"

type Schemas = components["schemas"]
export type GithubAccount = Schemas["GithubAccount"]
export type GithubSync = Schemas["GithubSync"]
export type GithubRepository = Schemas["GithubRepository"]
export type GithubList = Schemas["GithubList"]
export type RepositoryPreview = Schemas["GithubRepositoryPreview"]
export type RepositoryAction = Schemas["RepositoryActionRequest"]
export type RepositoryActionResult = Schemas["RepositoryActionResult"]

export interface RepositoryFilters {
  readonly relation: "starred" | "tracked" | null
  readonly list: string | null
}

const LARGEST_PAGE = 100

/** Every route here answers with a body, so none is a failure. */
function present<Answer>(answer: Answer | undefined): Answer {
  if (answer === undefined) throw new Error("The answer was empty.")
  return answer
}

/** The routes of the GitHub Catalog, all through the one gateway. */
export function githubSource(gateway: Gateway) {
  const read = async <Answer>(request: GatewayRequest) =>
    present(await gateway.request<Answer>(request))

  return {
    account: (signal?: AbortSignal) =>
      read<GithubAccount>({ path: "/v1/gh/account", signal }),
    /** As many star lists as one page can have, for the filter. */
    lists: (signal: AbortSignal) =>
      read<CursorPage<GithubList>>({
        path: "/v1/gh/lists",
        query: { limit: LARGEST_PAGE },
        signal,
      }),
    repositories: (
      { relation, list }: RepositoryFilters,
      { cursor, signal }: { cursor: string | null; signal: AbortSignal }
    ) =>
      read<CursorPage<GithubRepository>>({
        path: "/v1/gh/repositories",
        query: {
          ...(relation === null ? {} : { relation }),
          ...(list === null ? {} : { list_id: list }),
          ...(cursor === null ? {} : { cursor }),
        },
        signal,
      }),
    repository: (id: string, signal: AbortSignal) =>
      read<GithubRepository>({
        path: `/v1/gh/repositories/${encodeURIComponent(id)}`,
        signal,
      }),
    /** Reads the repository at GitHub and changes nothing. */
    preview: (body: Schemas["RepositoryPreviewRequest"]) =>
      read<RepositoryPreview>({
        path: "/v1/gh/repositories/preview",
        method: "POST",
        body,
      }),
    /** The key is a member of the body. The answer tells what became of it. */
    act: (body: RepositoryAction) =>
      read<RepositoryActionResult>({
        path: "/v1/gh/repositories/actions",
        method: "POST",
        body,
      }),
  }
}

export type GithubSource = ReturnType<typeof githubSource>
