import { describeServiceFailure } from "@/lib/service-failure"
import { wordsFor } from "@/lib/words"
import type { ListedPost, Post, Provider } from "./social-source"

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
])
const AUTHORITIES = new Map([
  ["explicit_user_capture", "You saved it here"],
  ["export_observation", "A data export named it"],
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

/** A post has no title, so its author and its time stand in. */
export const postTitle = ({ author, collected_at }: ListedPost | Post) =>
  `${author ?? "Post without an author"}, ${new Date(collected_at).toLocaleString()}`
