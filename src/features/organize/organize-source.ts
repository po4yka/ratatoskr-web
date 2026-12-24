import type { Gateway } from "@/api/gateway/client"
import type { HttpApiError } from "@/api/gateway/errors"
import type { components } from "@/api/generated/schema"

type Schemas = components["schemas"]
export type Tag = Schemas["LibraryTag"]
export type TagSummary = Schemas["LibraryTagSummary"]
export type Collection = Schemas["LibraryCollection"]
export type CollectionSummary = Schemas["LibraryCollectionSummary"]
export type CollectionItem = Schemas["LibraryCollectionItem"]

export interface ItemPage<Item> {
  readonly items: readonly Item[]
  readonly has_more: boolean
}

export interface CollectionContent extends ItemPage<CollectionItem> {
  readonly name: string
}

/** An object with the name that was asked for. An old one keeps its own. */
export interface Named<Item> {
  readonly value: Item
  readonly isNew: boolean
}

const GONE: HttpApiError = { kind: "not-found", status: 404 }
const PAGE_SIZE = 25
const LARGEST_PAGE = 100
const TAGS = "/v1/library/tags"
const COLLECTIONS = "/v1/library/collections"

const pageQuery = (page: number) => ({
  limit: PAGE_SIZE,
  offset: (page - 1) * PAGE_SIZE,
})

export const isNameTaken = (failure: unknown) =>
  (failure as Partial<HttpApiError> | null)?.code ===
  "platform.library.name_taken"

/** The server compares names without regard to case, and trims them. */
const sameName = (one: string, other: string) =>
  one.trim().toLowerCase() === other.trim().toLowerCase()

/** The routes that tags and collections have in common. */
function namedObjects<Item extends { name: string }, Summary extends Item>(
  gateway: Gateway,
  root: string
) {
  async function read(
    query: { limit: number; offset: number },
    signal?: AbortSignal
  ): Promise<ItemPage<Summary>> {
    const page = await gateway.request<ItemPage<Summary>>({
      path: root,
      query,
      signal,
    })
    return page ?? { items: [], has_more: false }
  }

  async function find(
    matches: (item: Summary) => boolean
  ): Promise<Summary | null> {
    let offset = 0
    for (;;) {
      const page = await read({ limit: LARGEST_PAGE, offset })
      const found = page.items.find(matches)
      if (found !== undefined) return found
      if (!page.has_more || page.items.length === 0) return null
      offset += page.items.length
    }
  }

  const body = (name: string): Schemas["LibraryName"] => ({ name: name.trim() })
  return {
    find,
    page: (page: number, signal: AbortSignal) => read(pageQuery(page), signal),
    /** As many as one page can have, for a control that offers a choice. */
    choices: (signal: AbortSignal) =>
      read({ limit: LARGEST_PAGE, offset: 0 }, signal),
    /**
     * A repeat after a lost answer finds the name in use, and so does a name
     * that the user has forgotten. Both want the object that is there.
     */
    async create(name: string): Promise<Named<Item>> {
      try {
        const value = await gateway.request<Item>({
          path: root,
          method: "POST",
          body: body(name),
        })
        if (value === undefined) throw new Error("The answer was empty.")
        return { value, isNew: true }
      } catch (failure) {
        const value = isNameTaken(failure)
          ? await find((item) => sameName(item.name, name))
          : null
        if (value === null) throw failure
        return { value, isNew: false }
      }
    },
    rename: (id: string, name: string) =>
      gateway.request({
        path: `${root}/${encodeURIComponent(id)}`,
        method: "PATCH",
        body: body(name),
      }),
    remove: (id: string) =>
      gateway.request({
        path: `${root}/${encodeURIComponent(id)}`,
        method: "DELETE",
      }),
  }
}

/** The calls about tags and collections, all through the one gateway. */
export function organizeSource(gateway: Gateway) {
  const collections = namedObjects<Collection, CollectionSummary>(
    gateway,
    COLLECTIONS
  )
  const itemTag = (analysisId: string, tagId: string) =>
    `/v1/library/items/${encodeURIComponent(analysisId)}/tags/${encodeURIComponent(tagId)}`
  const collectionItem = (collectionId: string, analysisId: string) =>
    `${COLLECTIONS}/${encodeURIComponent(collectionId)}/items/${encodeURIComponent(analysisId)}`

  return {
    tags: namedObjects<Tag, TagSummary>(gateway, TAGS),
    collections,
    tag: (analysisId: string, tagId: string) =>
      gateway.request({ path: itemTag(analysisId, tagId), method: "PUT" }),
    untag: (analysisId: string, tagId: string) =>
      gateway.request({ path: itemTag(analysisId, tagId), method: "DELETE" }),
    /**
     * One page of a collection with its name. The answer about a collection
     * does not hold the name yet, so it comes from the list of all.
     */
    async collection(
      collectionId: string,
      { page, signal }: { page: number; signal: AbortSignal }
    ): Promise<CollectionContent> {
      const [content, summary] = await Promise.all([
        gateway.request<Schemas["LibraryCollectionItemPage"]>({
          path: `${COLLECTIONS}/${encodeURIComponent(collectionId)}`,
          query: pageQuery(page),
          signal,
        }),
        collections.find(({ collection_id }) => collection_id === collectionId),
      ])
      if (content === undefined) throw new Error("The answer was empty.")
      // It was deleted between the two answers.
      if (summary === null) throw GONE
      return { ...content, name: summary.name }
    },
    /** Without a position, a new item goes to the end and an old one stays. */
    place(
      collectionId: string,
      { analysisId, position }: { analysisId: string; position?: number }
    ) {
      const body: Schemas["PlaceCollectionItem"] =
        position === undefined ? {} : { position }
      return gateway.request({
        path: collectionItem(collectionId, analysisId),
        method: "PUT",
        body,
      })
    },
    takeOut: (collectionId: string, analysisId: string) =>
      gateway.request({
        path: collectionItem(collectionId, analysisId),
        method: "DELETE",
      }),
  }
}

export type OrganizeSource = ReturnType<typeof organizeSource>
