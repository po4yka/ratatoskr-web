import type { components } from "@/api/generated/schema"
import type { HttpApiError } from "@/api/gateway/errors"
import { isInvalid, isUnclear } from "@/lib/request-failure"
import { describeFeedsFailure } from "./feed-words"

type FeedImport = components["schemas"]["FeedImport"]

/** The words for one feed and for several, in the order of the page. */
const PARTS: readonly [keyof FeedImport, one: string, many: string][] = [
  ["added", "was added", "were added"],
  ["existing", "was there already", "were there already"],
  [
    "refused",
    "has an address that Ratatoskr does not read",
    "have an address that Ratatoskr does not read",
  ],
  [
    "over_limit",
    "had no place, because you can follow at most 200",
    "had no place, because you can follow at most 200",
  ],
]

/** What became of the feeds of a file. A part without a feed is left out. */
export function importText(counts: FeedImport): string {
  const parts = PARTS.filter(([part]) => counts[part] > 0).map(
    ([part, one, many]) =>
      counts[part] === 1
        ? `1 feed ${one}.`
        : `${counts[part].toLocaleString()} feeds ${many}.`
  )
  if (parts.length === 0) return "The file has no feeds."
  if (counts.added > 0)
    parts.push(
      "Ratatoskr reads new feeds one after another, so a long list can take several minutes. You can leave this page."
    )
  return parts.join(" ")
}

export const TOO_LARGE = "The file is larger than 1 MiB. No feed was added."
export const UNREADABLE = "The file cannot be read. Choose it again."

/** One sentence for a file that was not imported. */
export function describeImportFailure(failure: unknown): string {
  const { status } = (failure ?? {}) as Partial<HttpApiError>
  if (status === 413) return "The file is too large. No feed was added."
  if (status === 503) return "This installation reads no feeds now."
  if (isInvalid(failure))
    return "This is no complete OPML file in UTF-8. No feed was added."
  if (isUnclear(failure))
    return "No answer came in time, so it is not known whether feeds were added. You can import the file again: a feed is never added twice."
  return describeFeedsFailure(failure, "The feeds were not added.")
}
