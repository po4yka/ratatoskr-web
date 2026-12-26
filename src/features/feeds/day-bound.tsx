import { entryCount } from "./feed-words"
import type { FeedPage } from "./feeds-source"

/** What all feeds together saved today, and how much they may. */
export function DayBound({
  page: { captures_today: used, daily_captures: bound },
}: {
  readonly page: FeedPage
}) {
  return (
    <p className="text-body">
      {bound === 0
        ? "This installation saves no entry without a click. You can save each one on the page of its feed."
        : `${used.toLocaleString()} of ${entryCount(bound)} were saved today without a click, for all feeds together. ${used < bound ? "" : "The others wait for a later day. "}A day is one in UTC.`}
    </p>
  )
}
