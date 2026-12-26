const API = "/v1/feeds"
const id = (tail) => `018f0000-0000-7000-8000-00000000${tail}`
const now = "2026-12-26T09:00:00Z"
const next = "2026-12-26T10:00:00Z"
const analysis_id = "018f0000-0000-7000-8000-00000000f001"
const failedOperation = id("e901")

let feeds = []
let entries = []
let added = 0

const feed = (tail, rest) => ({
  feed_id: id(tail),
  address: "https://example.org/feed.xml",
  feed_url: null,
  site_url: null,
  title: null,
  candidates: [],
  captures_today: 0,
  daily_captures: 10,
  state: "active",
  paused_reason: null,
  last_error: null,
  added_at: now,
  last_read_at: now,
  next_read_at: next,
  waiting_entries: 0,
  ...rest,
})

const entry = (tail, title, rest) => ({
  entry_id: id(tail),
  title,
  url: `https://example.org/${tail}`,
  published_at: now,
  first_seen_at: now,
  state: "known",
  ...rest,
})

export function resetFeeds() {
  added = 0
  feeds = [
    feed("e001", {
      title: "Garden notes",
      site_url: "https://example.org/",
      captures_today: 3,
      waiting_entries: 1,
    }),
    feed("e002", {
      address: "https://example.com/",
      state: "choosing",
      last_read_at: null,
      next_read_at: null,
      candidates: [
        {
          url: "https://example.com/all.xml",
          title: "All articles",
          format: "rss",
        },
        {
          url: "https://example.com/a-rather-long-address-without-a-break-in-it/comments/feed.atom",
          title: "Comments",
          format: "atom",
        },
      ],
    }),
    feed("e003", {
      title: "Winter beds",
      state: "failing",
      last_error: "unreachable",
    }),
    feed("e004", {
      title: "Old news",
      state: "paused",
      paused_reason: "gone",
      last_error: "gone",
      next_read_at: null,
    }),
  ]
  entries = [
    entry("e101", "Frost in the beds", { state: "waiting" }),
    entry("e102", "Clay and cold", {
      state: "captured",
      operation_id: id("e902"),
      operation_status: "succeeded",
      analysis_id,
    }),
    entry("e103", "A page behind a wall", {
      state: "captured",
      operation_id: failedOperation,
      operation_status: "failed",
    }),
    entry("e104", "Leaves of the last year"),
  ]
}
resetFeeds()

/** A new feed is read once it was looked at. */
function look(found) {
  const seen = { ...found }
  if (found.state === "pending")
    Object.assign(found, {
      state: "active",
      title: found.title ?? "All articles",
      last_read_at: now,
      next_read_at: next,
    })
  return seen
}

function add({ address }) {
  const known = feeds.find((one) => one.address === `https://${address}`)
  if (known !== undefined) return [200, known]
  added += 1
  feeds.unshift(
    feed(`e01${added}`, {
      address: `https://${address}`,
      state: "pending",
      last_read_at: null,
    })
  )
  return [201, { ...feeds[0] }]
}

/** Counts the feeds as Platform does. Only an `https` address is taken. */
async function importFile(request) {
  const parts = []
  for await (const part of request) parts.push(part)
  const text = Buffer.concat(parts).toString("utf8")
  if (!text.includes("</opml>"))
    return [400, { code: "platform.request.invalid", retryable: false }]
  const counts = { added: 0, existing: 0, refused: 0, over_limit: 0 }
  for (const [, address] of text.matchAll(/xmlUrl="([^"]*)"/g)) {
    if (!address.startsWith("https://")) counts.refused += 1
    else if (add({ address: address.slice(8) })[0] === 201) counts.added += 1
    else counts.existing += 1
  }
  return [200, counts]
}

function change(found, { feed_url, paused, ...rest }) {
  Object.assign(found, rest)
  if (feed_url !== undefined || (paused === false && found.state !== "active"))
    Object.assign(found, {
      state: "pending",
      paused_reason: null,
      last_error: null,
      candidates: [],
      next_read_at: next,
      feed_url: feed_url ?? found.feed_url,
    })
  if (paused === true)
    Object.assign(found, {
      state: "paused",
      paused_reason: "user",
      next_read_at: null,
    })
  return [200, { ...found }]
}

function entryPage(parameters) {
  const state = parameters.get("state")
  const items = entries.filter((one) => state === null || one.state === state)
  const from = Number(parameters.get("cursor") ?? 0)
  const until = from + 3
  return {
    items: items.slice(from, until),
    next_cursor: until < items.length ? String(until) : null,
  }
}

function save(entry_id) {
  const operation_id = "018f0000-0000-7000-8000-000000000103"
  const found = entries.find((one) => one.entry_id === entry_id)
  Object.assign(found, {
    state: "captured",
    operation_id,
    operation_status: "running",
  })
  return [202, { operation_id, status: "accepted" }]
}

const listOf = () => ({
  items: feeds.map(look),
  limit: 25,
  offset: 0,
  has_more: false,
  captures_today: 3,
  daily_captures: 20,
})

async function answer(request, { pathname, searchParams }, readJson) {
  const [feedId, part, entryId] = pathname.slice(API.length + 1).split("/")
  if (feedId === "")
    return request.method === "POST"
      ? add(await readJson(request))
      : [200, listOf()]
  if (feedId === "import") return importFile(request)
  const found = feeds.find((one) => one.feed_id === feedId)
  if (found === undefined)
    return [404, { code: "platform.resource.not_found", retryable: false }]
  if (entryId !== undefined) return save(entryId)
  if (part === "entries") return [200, entryPage(searchParams)]
  if (request.method === "PATCH") return change(found, await readJson(request))
  if (request.method === "DELETE") {
    feeds = feeds.filter((one) => one !== found)
    return [204]
  }
  return [200, look(found)]
}

/** Answers the routes of the feeds, or returns false. */
export async function feedRoutes(request, response, { url, readJson }) {
  if (url.pathname !== API && !url.pathname.startsWith(`${API}/`)) return false
  const [status, body] = await answer(request, url, readJson)
  response.writeHead(status, { "Content-Type": "application/json" })
  response.end(body === undefined ? undefined : JSON.stringify(body))
  return true
}
