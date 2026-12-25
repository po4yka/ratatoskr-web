import type { RepositoryFilters } from "./github-source"

const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i

/** The filters of an address. A value that is not valid is left out. */
export function parseFilters(search: string): RepositoryFilters {
  const parameters = new URLSearchParams(search)
  const relation = parameters.get("relation")
  const list = parameters.get("list") ?? ""
  return {
    relation:
      relation === "starred" || relation === "tracked" ? relation : null,
    list: UUID.test(list) ? list : null,
  }
}

export function filtersHref({ relation, list }: RepositoryFilters): string {
  const parameters = new URLSearchParams()
  if (relation !== null) parameters.set("relation", relation)
  if (list !== null) parameters.set("list", list)
  const search = parameters.toString()
  return search === "" ? "/github" : `/github?${search}`
}
