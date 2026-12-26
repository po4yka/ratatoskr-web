import { useCallback } from "react"
import { useParams } from "react-router"
import { Card } from "@/components/card"
import { Entry } from "@/components/entry"
import { ListSection } from "@/features/organize/list-section"
import { useList } from "@/lib/use-list"
import { usePageNumber } from "@/lib/use-page-number"
import { AddFeed } from "./add-feed"
import { DayBound } from "./day-bound"
import { FeedPage } from "./feed-page"
import { FeedStatus } from "./feed-status"
import {
  dayUse,
  describeFeedsFailure,
  entryCount,
  feedName,
} from "./feed-words"
import type { Feed } from "./feeds-source"
import { ImportFeeds } from "./import-feeds"
import { useAgain } from "./use-again"
import { useFeedsSource } from "./use-feeds-source"

function FeedRow({ feed }: { readonly feed: Feed }) {
  const { waiting_entries: waiting } = feed
  return (
    <Entry title={feedName(feed)} to={`/feeds/${feed.feed_id}`}>
      <FeedStatus feed={feed} />
      <p className="text-caption text-muted-foreground">
        {waiting === 0
          ? null
          : `${entryCount(waiting)} ${waiting === 1 ? "waits" : "wait"}. `}
        {dayUse(feed)}
      </p>
    </Entry>
  )
}

function Overview() {
  const source = useFeedsSource()
  const { page, setPage } = usePageNumber()
  const list = useList(
    useCallback(
      (signal: AbortSignal) => source.page(page, signal),
      [source, page]
    )
  )
  const { value, pending, hasFailed, refresh } = list
  const isFirstReadOpen = value?.items.some(({ state }) => state === "pending")
  useAgain(isFirstReadOpen === true && !pending && !hasFailed, refresh)
  const isSaving = value?.daily_captures !== 0

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-heading-sm font-semibold">Feeds</h1>
      <AddFeed isSaving={isSaving} onAdded={refresh} source={source} />
      <ImportFeeds isSaving={isSaving} onImported={refresh} source={source} />
      {value === null ? null : (
        <Card title="Today">
          <DayBound page={value} />
        </Card>
      )}
      <ListSection
        describe={describeFeedsFailure}
        empty="You follow no feed yet."
        label="Feeds"
        list={list}
        onPage={setPage}
        page={page}
      >
        {(feed) => <FeedRow feed={feed} key={feed.feed_id} />}
      </ListSection>
    </section>
  )
}

/** `/feeds`: the feeds of the user, or one of them. */
export default function FeedsPage() {
  const { feedId } = useParams()
  return feedId === undefined ? (
    <Overview />
  ) : (
    <FeedPage id={feedId} key={feedId} />
  )
}
