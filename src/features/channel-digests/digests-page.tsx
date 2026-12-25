import { useCallback } from "react"
import { useParams } from "react-router"
import { useCursorList } from "@/lib/use-cursor-list"
import { ChannelsSection } from "./channels-section"
import { DailySchedule } from "./daily-schedule"
import { DigestPage } from "./digest-page"
import { ResultsSection } from "./results-section"
import { RunSection } from "./run-section"
import { useDigestsSource } from "./use-digests-source"

function Overview() {
  const source = useDigestsSource()
  const channels = useCursorList(
    useCallback(
      (cursor: string | null, signal: AbortSignal) =>
        source.subscriptions(cursor, signal),
      [source]
    ),
    true
  )
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-heading-sm font-semibold">Channel digests</h1>
      <ChannelsSection list={channels} source={source} />
      {/* An unknown list says nothing about the channels. */}
      {channels.isLoaded ? (
        <RunSection
          hasChannel={
            // One that is on can be on a page that is not there yet.
            channels.hasMore || channels.items.some(({ enabled }) => enabled)
          }
          source={source}
        />
      ) : null}
      <DailySchedule />
      <ResultsSection source={source} />
    </section>
  )
}

/** `/digests`: the channels, a digest now and the digests, or one of them. */
export default function DigestsPage() {
  const { resultId } = useParams()
  return resultId === undefined ? <Overview /> : <DigestPage id={resultId} />
}
