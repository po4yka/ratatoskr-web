/* The deletion of an item, its repeat and the return of a source. */
const id = (tail) => `018f0000-0000-7000-8000-00000000${tail}`
const DELETION = id("e701")
const REPEAT = id("e702")
const now = "2026-12-25T09:00:00Z"

let isDeleted = false

export function resetItems() {
  isDeleted = false
}

const operation = (operation_id, changes) => ({
  operation_id,
  status: "succeeded",
  correlation_id: `operation:${operation_id}`,
  retryable: false,
  cancellable: false,
  item_removed: false,
  accepted_at: now,
  status_changed_at: now,
  terminated_at: now,
  ...changes,
})

/** The answer of a route of this file, or null for one of another file. */
export function itemAnswer({ method, path, analysisId }) {
  const item = `/v1/library/items/${analysisId}`
  if (method === "DELETE" && path === item) {
    isDeleted = true
    return [202, { operation_id: DELETION, status: "accepted" }]
  }
  if (isDeleted && path === item) return [404, null]
  if (isDeleted && path === "/v1/library/search")
    return [200, { items: [], limit: 25, offset: 0, has_more: false }]
  if (method === "POST" && path === `${item}/reanalysis`)
    return [202, { operation_id: REPEAT, status: "accepted" }]
  if (path === `/v1/operations/${DELETION}`)
    return [200, operation(DELETION, { kind: "library.item.delete" })]
  if (path === `/v1/operations/${REPEAT}`)
    return [
      200,
      operation(REPEAT, {
        kind: "library.item.reanalyze",
        status: "failed",
        errors: [
          {
            code: "knowledge.reanalysis.limit_reached",
            message: "The limit for new analyses is used up.",
            retryable: true,
          },
        ],
      }),
    ]
  return null
}
