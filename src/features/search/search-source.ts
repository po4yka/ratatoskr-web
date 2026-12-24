import type { Gateway } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"
import type { SearchState } from "./search-state"

export type LibraryItem = components["schemas"]["LibraryItem"]
export type LibraryPage = components["schemas"]["LibraryPage"]

const PAGE_SIZE = 25

/** One page of the library. Without a text it is the newest first. */
export function searchLibrary(
  gateway: Gateway,
  { state, signal }: { state: SearchState; signal: AbortSignal }
): Promise<LibraryPage | undefined> {
  const { query, read, tag, page } = state
  return gateway.request<LibraryPage>({
    path: "/v1/library/search",
    query: {
      ...(query === "" ? {} : { q: query }),
      ...(read === null ? {} : { read_state: read }),
      ...(tag === null ? {} : { tag_id: tag }),
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    },
    signal,
  })
}
