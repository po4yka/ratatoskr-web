import { readFileSync } from "node:fs"

const example = (path) =>
  JSON.parse(
    readFileSync(
      new URL(`../src/test/platform-examples/${path}.json`, import.meta.url)
    )
  )

const account = example("github/account")
const lists = example("github/lists")
const [analyzed, unread] = example("github/repositories").items

function repositories(query) {
  const list = query.get("list_id")
  if (list !== null && !lists.items.some(({ id }) => id === list)) return null
  const relation = query.get("relation")
  const items = [analyzed, unread].filter(
    (item) =>
      (relation === null || item[relation]) &&
      (list === null || item.lists.some(({ id }) => id === list))
  )
  // One on a page, so that "load more" has work to do.
  const start = Number(query.get("cursor") ?? 0)
  return {
    items: items.slice(start, start + 1),
    next_cursor: start + 1 < items.length ? String(start + 1) : null,
  }
}

/** The answer of a source route, or null for a `404`. */
export function sourceAnswer({ pathname, searchParams }) {
  switch (pathname) {
    case "/v1/gh/account":
      return account
    case "/v1/gh/lists":
      return lists
    case "/v1/gh/repositories":
      return repositories(searchParams)
    default:
      return (
        [analyzed, unread].find(
          ({ id }) => pathname === `/v1/gh/repositories/${id}`
        ) ?? null
      )
  }
}

/** The analysis of the one source that has one. */
export const sourceAnalysis = (pathname, analysisId) =>
  pathname === `/v1/library/sources/repository/${analyzed.source_id}/analysis`
    ? {
        analysis_id: analysisId,
        analyzed_at: analyzed.analysis.finished_at,
        title: null,
      }
    : null
