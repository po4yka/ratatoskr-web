import { When } from "@/features/sessions/site-session-group"
import { stateText } from "./feed-words"
import type { Feed } from "./feeds-source"

/** How a feed does, and when Platform reads it next. */
export function FeedStatus({ feed }: { readonly feed: Feed }) {
  const next = feed.next_read_at
  return (
    <>
      <p className="text-body">{stateText(feed)}</p>
      {next == null ? null : (
        <p className="text-caption text-muted-foreground">
          {feed.state === "failing" ? "Next try: " : "Next read: "}
          <When none="not known" value={next} />
        </p>
      )}
    </>
  )
}
