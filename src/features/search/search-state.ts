import type { components } from "@/api/generated/schema"

export type ReadState = components["schemas"]["ReadState"]

/** What the address of the search page holds. */
export interface SearchState {
  readonly query: string
  /** Null shows read and unread results. */
  readonly read: ReadState | null
  readonly page: number
}

/** The limit of the server, in characters. */
const QUERY_LIMIT = 512

export const isTooLong = (query: string) => [...query].length > QUERY_LIMIT

export function parseSearchState(search: string): SearchState {
  const parameters = new URLSearchParams(search)
  const read = parameters.get("read")
  const page = Number(parameters.get("page"))
  return {
    query: parameters.get("q")?.trim() ?? "",
    read: read === "read" || read === "unread" ? read : null,
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  }
}

export function searchHref({ query, read, page }: SearchState): string {
  const parameters = new URLSearchParams()
  if (query !== "") parameters.set("q", query)
  if (read !== null) parameters.set("read", read)
  if (page > 1) parameters.set("page", String(page))
  const search = parameters.toString()
  return search === "" ? "/" : `/?${search}`
}
