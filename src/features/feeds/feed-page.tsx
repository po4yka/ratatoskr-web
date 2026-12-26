import { useRef } from "react"
import { RecordPage } from "@/components/record-page"
import { EntriesSection } from "./entries-section"
import { FeedChoice } from "./feed-choice"
import { FeedEnd } from "./feed-end"
import { FeedSettings } from "./feed-settings"
import { FeedStateCard } from "./feed-state-card"
import { describeFeedsFailure, feedName } from "./feed-words"
import { useFeed } from "./use-feed"

/** `/feeds/:feedId`: how one feed does, its settings and its entries. */
export function FeedPage({ id }: { readonly id: string }) {
  const { record, accept } = useFeed(id)
  const state = useRef<HTMLDivElement>(null)
  return (
    <RecordPage
      back={{ to: "/feeds", label: "All feeds" }}
      describe={describeFeedsFailure}
      missing="There is no such feed, or it is not one of yours."
      noun="feed"
      record={record}
      titleOf={feedName}
    >
      {(feed) => (
        <>
          <FeedStateCard feed={feed} focusRef={state} onChanged={accept} />
          {feed.state === "choosing" ? (
            <FeedChoice
              feed={feed}
              onChanged={(chosen) => {
                accept(chosen)
                // The choice goes away with its control.
                if (chosen.state !== "choosing") state.current?.focus()
              }}
            />
          ) : (
            // A read that ended can have brought other entries.
            <EntriesSection feed={feed} key={feed.last_read_at ?? "unread"} />
          )}
          <FeedSettings feed={feed} onChanged={accept} />
          <FeedEnd feed={feed} />
        </>
      )}
    </RecordPage>
  )
}
