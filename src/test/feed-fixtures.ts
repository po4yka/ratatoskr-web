import type { components } from "@/api/generated/schema"
import { renderLibrary, type Answers } from "./library-fixtures"

type Schemas = components["schemas"]
export type Feed = Schemas["Feed"]
export type FeedEntry = Schemas["FeedEntry"]

const id = (tail: string) => `018f0000-0000-7000-8000-00000000${tail}`
export const OPERATION = id("e901")
export const ANALYSIS = id("e801")

export const active: Feed = {
  feed_id: id("e001"),
  address: "https://example.org/feed.xml?key=not-for-a-page",
  feed_url: "https://example.org/feed.xml?key=not-for-a-page",
  site_url: "https://example.org/",
  title: "Garden notes",
  candidates: [],
  captures_today: 4,
  daily_captures: 10,
  state: "active",
  paused_reason: null,
  last_error: null,
  added_at: "2026-12-20T09:00:00Z",
  last_read_at: "2026-12-26T09:00:00Z",
  next_read_at: "2026-12-26T10:00:00Z",
  waiting_entries: 2,
}
export const pending: Feed = {
  ...active,
  feed_id: id("e002"),
  address: "https://example.com/private/not-for-a-page",
  feed_url: null,
  site_url: null,
  title: null,
  state: "pending",
  last_read_at: null,
  waiting_entries: 0,
}
export const choosing: Feed = {
  ...pending,
  feed_id: id("e003"),
  state: "choosing",
  next_read_at: null,
  candidates: [
    {
      url: "https://example.com/all.xml",
      title: "All articles",
      format: "rss",
    },
    { url: "https://example.com/talk.xml", title: null, format: null },
  ],
}

export const pageOf = (
  items: Feed[],
  rest: Partial<Schemas["FeedPage"]> = {}
): Schemas["FeedPage"] => ({
  items,
  limit: 25,
  offset: 0,
  has_more: false,
  captures_today: 3,
  daily_captures: 20,
  ...rest,
})

const entry = (tail: string, rest: Partial<FeedEntry>): FeedEntry => ({
  entry_id: id(tail),
  title: `Entry ${tail}`,
  url: `https://example.org/${tail}`,
  first_seen_at: "2026-12-26T09:00:00Z",
  state: "known",
  item_removed: false,
  ...rest,
})
export const waiting = entry("e101", {
  title: "Frost in the beds",
  published_at: "2026-12-26T08:00:00Z",
  state: "waiting",
})
export const saved = entry("e102", {
  title: "Clay and cold",
  state: "captured",
  operation_id: OPERATION,
  operation_status: "succeeded",
  analysis_id: ANALYSIS,
})
export const failed = entry("e103", {
  title: "A page behind a wall",
  state: "captured",
  operation_id: OPERATION,
  operation_status: "failed",
})

const API = "/v1/feeds"
const ONE = `${API}/${active.feed_id}`
export const feeds = {
  list: `GET ${API}`,
  add: `POST ${API}`,
  import: `POST ${API}/import`,
  one: (feed: Feed) => `GET ${API}/${feed.feed_id}`,
  change: (feed: Feed) => `PATCH ${API}/${feed.feed_id}`,
  end: `DELETE ${ONE}`,
  entries: `GET ${ONE}/entries`,
  save: (item: FeedEntry) => `POST ${ONE}/entries/${item.entry_id}/capture`,
}

/** Mount the application in a deployment that reads feeds. */
export const renderFeeds = (answers: Answers = {}, path = "/feeds") =>
  renderLibrary(path, {
    "GET /v1/capabilities": () => ({
      capabilities: ["feeds.manage"],
      services: [],
    }),
    [feeds.list]: () => pageOf([active, pending]),
    ...Object.fromEntries(
      [active, pending, choosing].map((feed) => [feeds.one(feed), () => feed])
    ),
    [feeds.entries]: () => ({ items: [waiting, saved, failed] }),
    ...answers,
  })

/** Mount the page of one feed. */
export const renderFeed = (feed: Feed = active, answers: Answers = {}) =>
  renderFeeds(
    { [feeds.one(feed)]: () => feed, ...answers },
    `/feeds/${feed.feed_id}`
  )
