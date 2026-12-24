import type { components } from "@/api/generated/schema"

export type ReadState = components["schemas"]["ReadState"]

/** What the address of the search page holds. */
export interface SearchState {
  readonly query: string
  /** Null shows read and unread results. */
  readonly read: ReadState | null
  /** The id of a tag. Null shows results with every tag and with none. */
  readonly tag: string | null
  readonly page: number
}

const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i

const pageOf = (value: string | null) => {
  const page = Number(value)
  return Number.isSafeInteger(page) && page > 0 ? page : 1
}

export function parseSearchState(search: string): SearchState {
  const parameters = new URLSearchParams(search)
  const read = parameters.get("read")
  const tag = parameters.get("tag") ?? ""
  return {
    query: parameters.get("q")?.trim() ?? "",
    read: read === "read" || read === "unread" ? read : null,
    tag: UUID.test(tag) ? tag : null,
    page: pageOf(parameters.get("page")),
  }
}

export function searchHref({ query, read, tag, page }: SearchState): string {
  const parameters = new URLSearchParams()
  if (query !== "") parameters.set("q", query)
  if (read !== null) parameters.set("read", read)
  if (tag !== null) parameters.set("tag", tag)
  if (page > 1) parameters.set("page", String(page))
  const search = parameters.toString()
  return search === "" ? "/" : `/?${search}`
}
