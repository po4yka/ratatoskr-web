import type { GatewayRequest } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"
import { gatewayOf, renderApp } from "@/test/app-harness"

/* The library routes as the pinned contract describes them. */
type Schemas = components["schemas"]

export const ANALYSIS = "018f0000-0000-7000-8000-00000000f001"
const OTHER = "018f0000-0000-7000-8000-00000000f002"
const DOCUMENT = "018f0000-0000-7000-8000-00000000f101"

export const item: Schemas["LibraryItem"] = {
  analysis_id: ANALYSIS,
  document_id: DOCUMENT,
  title: "Evidence at the boundary",
  read_state: "unread",
}
export const readItem: Schemas["LibraryItem"] = {
  analysis_id: OTHER,
  document_id: OTHER,
  title: "A second article",
  read_state: "read",
}
export const pageOf = (
  items: Schemas["LibraryItem"][],
  rest: Partial<Schemas["LibraryPage"]> = {}
): Schemas["LibraryPage"] => ({
  items,
  limit: 25,
  offset: 0,
  has_more: false,
  ...rest,
})

export const analysis: Schemas["LibraryAnalysis"] = {
  analysis_id: ANALYSIS,
  family: "article",
  contract_version: "article_v1",
  provider: "example-provider",
  model: "example-model",
  document_id: DOCUMENT,
  title: "Evidence at the boundary",
  analyzed_at: "2026-12-20T09:00:00Z",
  source_url: "https://archive.example/evidence",
  read_state: "unread",
  favorite: false,
  tags: [],
  result: {
    summary: "A reader needs evidence.",
    key_points: [
      { text: "Show the source.", source_block_indexes: [1] },
      { text: "Show the gaps.", source_block_indexes: [2] },
    ],
  },
  citations: [
    { path: "/key_points/0", block_id: "b1" },
    { path: "/key_points/1", block_id: "b2" },
  ],
}

export const listOf = <Item>(items: Item[], has_more = false) => ({
  items,
  limit: 25,
  offset: 0,
  has_more,
})
const TAG = "018f0000-0000-7000-8000-00000000f201"
export const tag: Schemas["LibraryTagSummary"] = {
  tag_id: TAG,
  name: "Evidence",
  item_count: 3,
}
const COLLECTION = "018f0000-0000-7000-8000-00000000f301"
export const collection: Schemas["LibraryCollectionSummary"] = {
  collection_id: COLLECTION,
  name: "Reading",
  item_count: 2,
  updated_at: "2026-12-20T09:00:00Z",
}

/** What the gateway throws for a name that is in use. */
export const nameTaken = {
  kind: "conflict",
  status: 409,
  code: "platform.library.name_taken",
}

type Block = Schemas["LibraryBlock"]
export const block = (
  block_id: string,
  fields: { kind: string } & Record<string, unknown>
): Block => ({ block_id, in_context: true, continues: false, ...fields })

export const partOf = (
  blocks: Block[],
  next_offset: number | null = null
): Schemas["LibraryDocumentPage"] => ({
  analysis_id: ANALYSIS,
  document_id: DOCUMENT,
  title: "Evidence at the boundary",
  language: "en",
  blocks,
  next_offset,
})

export const text = [
  block("b0", { kind: "heading", level: 1, text: "Why evidence" }),
  block("b1", { kind: "paragraph", text: "The source is named." }),
  block("b2", { kind: "paragraph", text: "The gaps are named." }),
]

export type Answers = Readonly<
  Record<string, (request: GatewayRequest) => unknown>
>
const ITEM = `/v1/library/items/${ANALYSIS}`
export const routes = {
  search: "GET /v1/library/search",
  analysis: `GET ${ITEM}`,
  document: `GET ${ITEM}/document`,
  readState: `PUT ${ITEM}/read-state`,
  favorite: `PUT ${ITEM}/favorite`,
  tags: "GET /v1/library/tags",
  createTag: "POST /v1/library/tags",
  tag: `/v1/library/tags/${TAG}`,
  itemTag: `${ITEM}/tags/${TAG}`,
  collections: "GET /v1/library/collections",
  createCollection: "POST /v1/library/collections",
  collection: `/v1/library/collections/${COLLECTION}`,
  collectionItem: `/v1/library/collections/${COLLECTION}/items/${ANALYSIS}`,
}

const defaults: Answers = {
  "GET /v1/capabilities": () => ({
    capabilities: ["library.search", "library.read_state"],
    services: [],
  }),
  [routes.search]: () => pageOf([item, readItem]),
  [routes.analysis]: () => analysis,
  [routes.document]: () => partOf(text),
  [routes.readState]: ({ body }) => body,
  [routes.favorite]: ({ body }) => body,
  [routes.tags]: () => listOf([tag]),
  [routes.collections]: () => listOf([collection]),
}

/** Mount the application at `path`. The list records every request. */
export function renderLibrary(
  path: string,
  answers: Answers = {}
): GatewayRequest[] {
  window.history.replaceState(null, "", path)
  const calls: GatewayRequest[] = []
  const all = { ...defaults, ...answers }
  renderApp({
    gateway: gatewayOf(async (request) => {
      calls.push(request)
      const answer = all[`${request.method ?? "GET"} ${request.path}`]
      if (answer === undefined) throw { kind: "not-found", status: 404 }
      return answer(request)
    }),
  })
  return calls
}

/** Throws what the gateway throws for a failure of this kind. */
export function failing(failure: object): () => never {
  return () => {
    throw failure
  }
}
