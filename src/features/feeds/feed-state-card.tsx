import type { RefObject } from "react"
import { Card } from "@/components/card"
import { Fact, Facts } from "@/components/facts"
import { Button } from "@/components/ui/button"
import { When } from "@/features/sessions/site-session-group"
import { ChangeState } from "./change-state"
import { FeedStatus } from "./feed-status"
import { dayUse } from "./feed-words"
import type { Feed } from "./feeds-source"
import { useChange } from "./use-change"
import { WebLink } from "./web-link"

function Addresses({ feed }: { readonly feed: Feed }) {
  const { address, feed_url, site_url } = feed
  return (
    <Facts>
      <Fact name="Address that you added">
        <span className="wrap-anywhere">{address}</span>
      </Fact>
      {feed_url == null || feed_url === address ? null : (
        <Fact name="Feed that was found">
          <span className="wrap-anywhere">{feed_url}</span>
        </Fact>
      )}
      {site_url == null ? null : (
        <Fact name="Site">
          <WebLink address={site_url}>{site_url}</WebLink>
        </Fact>
      )}
      <Fact name="Last read that ended well">
        <When none="Not yet" value={feed.last_read_at} />
      </Fact>
    </Facts>
  )
}

/** How the feed does, and the pause. A choice of a feed comes before a pause. */
export function FeedStateCard({
  feed,
  focusRef,
  onChanged,
}: {
  readonly feed: Feed
  /** Takes the focus when the control that was pressed is gone. */
  readonly focusRef: RefObject<HTMLDivElement | null>
  readonly onChanged: (feed: Feed) => void
}) {
  const change = useChange(feed.feed_id, onChanged)
  const isPaused = feed.state === "paused"
  return (
    <Card title="State">
      <div
        className="flex flex-col gap-1 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        ref={focusRef}
        tabIndex={-1}
      >
        <FeedStatus feed={feed} />
        <p className="text-caption text-muted-foreground">{dayUse(feed)}</p>
      </div>
      {feed.state === "choosing" ? null : (
        <div className="flex flex-col items-start gap-2">
          <Button
            disabled={change.pending}
            focusableWhenDisabled
            onClick={() => void change.change({ paused: !isPaused })}
            variant="outline"
          >
            {isPaused ? "Read the feed again" : "Pause the feed"}
          </Button>
          <ChangeState change={change} />
        </div>
      )}
      <Addresses feed={feed} />
    </Card>
  )
}
