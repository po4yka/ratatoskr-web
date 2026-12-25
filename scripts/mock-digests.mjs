const API = "/v1/channel-digests"
const id = (tail) => `018f0000-0000-7000-8000-00000000${tail}`
const RUN = id("d900")
const now = "2026-12-25T09:00:00Z"
const read = "2026-12-24T06:00:10Z"

let channels = []
let current = null
let changes = 0
let reads = 0

export function resetDigests() {
  channels = [
    ["garden_notes", true, "available"],
    ["gardn_club", true, "not_found"],
    ["old_news", false, "not_read_yet"],
  ].map(([channel_username, enabled, read_state], index) => ({
    subscription_id: id(`d00${index}`),
    channel_username,
    enabled,
    read_state,
    ...(read_state === "not_read_yet" ? {} : { read_state_at: read }),
  }))
  current = null
  changes = 0
  reads = 0
}
resetDigests()

const summary = (tail, day, rest) => ({
  result_id: id(tail),
  run_id: id(tail.replace("d1", "d2")),
  created_at: `2026-12-${day}T06:05:00Z`,
  window: {
    start_at: `2026-12-${day - 1}T06:00:00Z`,
    end_at: `2026-12-${day}T06:00:00Z`,
  },
  output_language: "ru",
  trigger: "scheduled",
  ...rest,
})
const partial = summary("d101", 24, {
  outcome: "partial",
  trigger: "on_demand",
})
const results = [
  partial,
  summary("d102", 23, { outcome: "completed" }),
  summary("d103", 22, {
    outcome: "failed",
    safe_failure_class: "provider_timeout",
  }),
]
const citation = (tail) => `channel-post-revision:${id(tail)}`
const digest = {
  ...partial,
  recap_id: id("d301"),
  citation_count: 9,
  recap: {
    output_language: "ru",
    headline: "Заморозки закрывают сезон",
    overview:
      "Садоводы укрывают грядки.\nОдин канал <b>советует</b> подождать.",
    topics: [
      {
        label: "Заморозки",
        summary: "Первые заморозки пришли на неделю раньше.",
        citations: [citation("d401"), citation("d402")],
      },
    ],
    notable_items: [
      {
        title: "Грядка на глине",
        summary: "Глина дольше держит холод.",
        citations: [citation("d403")],
      },
    ],
    coverage: {
      channel_count: 2,
      selected_count: 12,
      included_count: 9,
      omitted_count: 3,
    },
    warnings: ["context_omitted_sources", "partial_acquisition"],
  },
  sources: [
    ["d401", 41],
    ["d403", 43],
  ].map(([tail, post]) => ({
    citation: citation(tail),
    channel_username: "garden_notes",
    published_at: "2026-12-23T20:00:00Z",
    public_link: `https://t.me/garden_notes/${post}`,
  })),
}

export const digestSchedule = (owner_user_id) => ({
  schedule_id: id("d501"),
  service_name: "ratatoskr-channel-digests",
  name: "daily-digest",
  owner_user_id,
  enabled: true,
  next_due_at: "2026-12-26T06:00:00Z",
})

/** One page after the other, so that "Load more" has work to do. */
function resultPage(cursor) {
  if (cursor === null) return { results: results.slice(0, 2), next_cursor: "2" }
  return { results: results.slice(Number(cursor)) }
}

/** The first two reads come at once, the third one after a wait. It ends the work. */
function operation(operation_id) {
  reads += 1
  const isDone = reads > 2
  const isRun = operation_id === RUN
  return {
    operation_id,
    kind: isRun ? "channel_digest.run" : "channel_digest.subscription.set",
    status: !isDone ? "running" : isRun ? "partially_succeeded" : "succeeded",
    stage: !isDone ? "acquiring" : isRun ? "completed" : "applied",
    correlation_id: `operation:${operation_id}`,
    retryable: false,
    cancellable: false,
    accepted_at: now,
    status_changed_at: isDone ? "2026-12-25T09:00:05Z" : now,
    warnings:
      isDone && isRun
        ? [
            {
              code: "channel_digest.context_omitted",
              message:
                "Some selected posts did not fit the recap context and were left out.",
              retryable: false,
            },
          ]
        : [],
    results:
      isDone && isRun
        ? [
            {
              result_kind: "channel_digest.result",
              target: `channel-digest-result:${digest.result_id}`,
            },
          ]
        : [],
    ...(isDone ? { terminated_at: "2026-12-25T09:00:05Z" } : {}),
  }
}

function set(name, { desired_state }) {
  const enabled = desired_state === "active"
  const known = channels.find((channel) => channel.channel_username === name)
  if (known === undefined)
    channels.unshift({
      subscription_id: id(`d0${10 + channels.length}`),
      channel_username: name,
      enabled,
      read_state: "not_read_yet",
    })
  else known.enabled = enabled
  changes += 1
  return accept(id(`d9${String(changes).padStart(2, "0")}`))
}

function accept(operation_id) {
  current = operation_id
  reads = 0
  return [202, { operation_id, status: "accepted" }]
}

async function answer(request, { pathname, searchParams }, readJson) {
  if (pathname === `/v1/operations/${current}`) return [200, operation(current)]
  if (!pathname.startsWith(`${API}/`)) return null
  const path = pathname.slice(API.length + 1)
  if (path === "runs") return accept(RUN)
  if (request.method === "PUT")
    return set(path.split("/")[1], await readJson(request))
  if (path === "subscriptions") return [200, { subscriptions: channels }]
  if (path === "results") return [200, resultPage(searchParams.get("cursor"))]
  if (path === `results/${digest.result_id}`) return [200, digest]
  return [404, { code: "platform.resource.not_found", retryable: false }]
}

/** Answers the routes of the digests and of their operations, or returns false. */
export async function digestRoutes(request, response, { url, readJson }) {
  const found = await answer(request, url, readJson)
  if (found === null) return false
  response.writeHead(found[0], { "Content-Type": "application/json" })
  response.end(JSON.stringify(found[1]))
  return true
}
