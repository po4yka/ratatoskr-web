import { describeServiceFailure } from "@/lib/service-failure"
import { wordsFor } from "@/lib/words"
import type { Bookmark, ListedPost, Post, Provider } from "./social-source"

/** One sentence for a failed read of a social archive. */
export const describeSocialFailure =
  ({ name }: Provider) =>
  (failure: unknown, fallback: string) =>
    describeServiceFailure(failure, {
      service: `The archive of ${name}`,
      fallback,
    })

const METHODS = new Map([
  ["browser_extension", "Saved with the browser extension"],
  ["sent_link", "Saved by its link"],
  ["data_export", "From a data export"],
  ["official_api", "Your bookmark at X"],
])
const AUTHORITIES = new Map([
  ["explicit_user_capture", "You saved it here"],
  ["export_observation", "A data export named it"],
  ["authoritative_platform_state", "The provider said that you bookmarked it"],
])
const AVAILABILITY = new Map([
  ["available", "Available"],
  ["deleted", "Deleted"],
  ["private_or_inaccessible", "Private or not reachable"],
  ["unknown", "Never checked"],
])

export const methodText = (method: string) => wordsFor(METHODS, method)
export const authorityText = (authority: string) =>
  wordsFor(AUTHORITIES, authority)
export const availabilityText = (state: string) => wordsFor(AVAILABILITY, state)

export const NO_TEXT = "Saved without its text."

export const HOW_TO_ADD_TEXT =
  "To add the text, open the post and click the browser extension."

/** Only X has bookmarks, and a capture there has none. */
export const bookmarkOf = (post: ListedPost | Post): Bookmark | null =>
  "bookmark" in post ? post.bookmark : null

export const goneText = (name: string) =>
  `No longer in your bookmarks at ${name}. The archive keeps the post.`

/**
 * The time that stands in the title. A bookmark was collected when a scan
 * began, which many of them share and which nobody may read as the time of
 * saving, so its title says what the time is.
 */
function titleTime(post: ListedPost | Post): string {
  const collected = new Date(post.collected_at).toLocaleString()
  if (bookmarkOf(post) === null) return collected
  return "published_at" in post && post.published_at !== null
    ? `published ${new Date(post.published_at).toLocaleString()}`
    : `found ${collected}`
}

/** A post has no title, so its author and a time stand in. */
export const postTitle = (post: ListedPost | Post) =>
  `${post.author ?? "Post without an author"}, ${titleTime(post)}`
