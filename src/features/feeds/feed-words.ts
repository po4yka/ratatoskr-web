import type { HttpApiError } from "@/api/gateway/errors"
import {
  describeFailure,
  describeWriteFailure,
  isInvalid,
  isNotFound,
  isUnclear,
} from "@/lib/request-failure"
import { webAddress } from "@/lib/web-address"
import { spaced } from "@/lib/words"
import type { Feed } from "./feeds-source"

/**
 * The name of a feed. An address can hold a private token in its path or its
 * query, so a feed without a title is named by its host only.
 */
export function feedName({ title, address }: Feed): string {
  const site = webAddress(address)
  return (
    title?.trim() ||
    (site === null ? "Feed without a title" : new URL(site).hostname)
  )
}

/** How much of its own bound a feed used today. A save by a click does not count. */
export const dayUse = ({ captures_today: used, daily_captures: bound }: Feed) =>
  `${used} of ${bound} saved today without a click.`

const ERRORS = new Map<string, string>([
  ["unreachable", "the site did not answer"],
  ["refused", "the site refused the read"],
  ["not_found", "there is nothing at the address"],
  ["gone", "the feed is gone for good"],
  ["rate_limited", "the site asked to come later"],
  ["no_feed", "the page names no feed"],
  ["unreadable", "the answer is no feed that can be read"],
  ["too_large", "the feed is too large"],
  ["address_denied", "Ratatoskr does not read addresses of this kind"],
])

const PAUSES = new Map<string, string>([
  ["user", "Paused by you."],
  ["no_feed", "Stopped: there is no feed here that Ratatoskr can read."],
  ["gone", "Stopped: the site says that the feed is gone for good."],
  ["failing", "Stopped: every read failed for weeks."],
  ["duplicate", "Stopped: you have the same feed through another address."],
])

const errorText = (error: string) => ERRORS.get(error) ?? spaced(error)

function pauseText({ paused_reason: reason, last_error: error }: Feed) {
  const why = PAUSES.get(reason ?? "") ?? `Paused: ${spaced(reason ?? "")}.`
  if (error == null || (reason !== "no_feed" && reason !== "failing"))
    return why
  const cause = errorText(error)
  return `${why} ${cause.charAt(0).toUpperCase()}${cause.slice(1)}.`
}

const STATES = new Map<string, (feed: Feed) => string>([
  ["pending", () => "Waiting for the first read."],
  [
    "choosing",
    ({ candidates }) => `The site has ${candidates.length} feeds. Choose one.`,
  ],
  ["active", () => "The last read ended well."],
  [
    "failing",
    ({ last_error }) =>
      last_error == null
        ? "The last read failed."
        : `The last read failed: ${errorText(last_error)}.`,
  ],
  ["paused", pauseText],
])

/** How a feed does, in words. An unknown state stays as it is. */
export const stateText = (feed: Feed): string =>
  STATES.get(feed.state)?.(feed) ?? spaced(feed.state)

export const entryCount = (count: number) =>
  `${count.toLocaleString()} ${count === 1 ? "entry" : "entries"}`

/** One sentence for a failed read of the feeds. */
export function describeFeedsFailure(failure: unknown, fallback: string) {
  const { kind } = (failure ?? {}) as Partial<HttpApiError>
  return kind === "forbidden"
    ? "Your account may not use feeds."
    : describeFailure(failure, fallback)
}

/** One sentence for an address that was not added. It never repeats it. */
export function describeAddFailure(failure: unknown): string {
  const { code, status } = (failure ?? {}) as Partial<HttpApiError>
  if (code === "platform.feed.limit_reached")
    return "You follow 200 feeds, and more are not possible. End one first."
  if (status === 503) return "This installation reads no feeds now."
  if (isInvalid(failure))
    return "This address cannot be a feed. It has to be a web address, without a user name, a password or a port of its own."
  if (isUnclear(failure))
    return "No answer came in time, so it is not known whether the feed was added. You can add it again: it is never added twice."
  return describeFeedsFailure(failure, "The feed was not added.")
}

/** One sentence for a failed change of a feed or of an entry. */
export function describeChangeFailure(
  failure: unknown,
  texts: { readonly refused: string; readonly unknown: string }
): string {
  return isNotFound(failure)
    ? `${texts.refused} It is not there any more.`
    : describeWriteFailure(failure, texts)
}
