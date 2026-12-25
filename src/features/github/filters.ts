import { uuidOf } from "@/lib/uuid"
import type { RepositoryFilters } from "./github-source"

/** The filters of an address. A value that is not valid is left out. */
export function parseFilters(search: string): RepositoryFilters {
  const parameters = new URLSearchParams(search)
  const relation = parameters.get("relation")
  return {
    relation:
      relation === "starred" || relation === "tracked" ? relation : null,
    list: uuidOf(parameters.get("list")),
  }
}

export function filtersHref({ relation, list }: RepositoryFilters): string {
  const parameters = new URLSearchParams()
  if (relation !== null) parameters.set("relation", relation)
  if (list !== null) parameters.set("list", list)
  const search = parameters.toString()
  return search === "" ? "/github" : `/github?${search}`
}
