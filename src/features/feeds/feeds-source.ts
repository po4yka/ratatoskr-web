import type { Gateway } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"

type Schemas = components["schemas"]
export type Feed = Schemas["Feed"]
export type FeedPage = Schemas["FeedPage"]
export type FeedEntry = Schemas["FeedEntry"]
export type FeedEntryPage = Schemas["FeedEntryPage"]
export type FeedEntryState = Schemas["FeedEntryState"]
export type FeedChange = Schemas["ChangeFeed"]
type NewFeed = Schemas["AddFeed"]

const API = "/v1/feeds"
const PAGE_SIZE = 25

/** A body has to come with these answers. */
async function answered<Value>(
  answer: Promise<Value | undefined>
): Promise<Value> {
  const value = await answer
  if (value === undefined) throw { kind: "terminal", status: 502 }
  return value
}

export function feedsSource(gateway: Gateway) {
  const pathOf = (id: string) => `${API}/${encodeURIComponent(id)}`
  return {
    page: (page: number, signal: AbortSignal) =>
      answered(
        gateway.request<FeedPage>({
          path: API,
          query: { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE },
          signal,
        })
      ),
    feed: (id: string, signal: AbortSignal) =>
      answered(gateway.request<Feed>({ path: pathOf(id), signal })),
    /** Only the status divides a new subscription from one that was there. */
    async add(body: NewFeed) {
      let isNew = false
      const feed = await answered(
        gateway.request<Feed>({
          path: API,
          method: "POST",
          body,
          onStatus: (status) => {
            isNew = status === 201
          },
        })
      )
      return { feed, isNew }
    },
    /** The file goes as it is. */
    importFile: (bytes: Uint8Array<ArrayBuffer>) =>
      answered(
        gateway.request<Schemas["FeedImport"]>({
          path: `${API}/import`,
          method: "POST",
          bytes,
        })
      ),
    change: (id: string, body: FeedChange) =>
      answered(
        gateway.request<Feed>({ path: pathOf(id), method: "PATCH", body })
      ),
    end: (id: string) =>
      gateway.request({ path: pathOf(id), method: "DELETE" }),
    entries: (
      id: string,
      {
        state,
        cursor,
        signal,
      }: {
        readonly state: FeedEntryState | null
        readonly cursor: string | null
        readonly signal: AbortSignal
      }
    ) =>
      answered(
        gateway.request<FeedEntryPage>({
          path: `${pathOf(id)}/entries`,
          query: {
            limit: PAGE_SIZE,
            ...(state === null ? {} : { state }),
            ...(cursor === null ? {} : { cursor }),
          },
          signal,
        })
      ),
    save: (id: string, entry: string) =>
      answered(
        gateway.request<Schemas["FeedEntryCapture"]>({
          path: `${pathOf(id)}/entries/${encodeURIComponent(entry)}/capture`,
          method: "POST",
        })
      ),
  }
}
