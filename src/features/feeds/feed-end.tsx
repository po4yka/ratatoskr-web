import { useRef } from "react"
import { useNavigate } from "react-router"
import { Card } from "@/components/card"
import { RemovalDialog } from "@/components/removal-dialog"
import { Button } from "@/components/ui/button"
import { untilGone } from "@/features/organize/write-failure"
import { useRemoval } from "@/lib/use-removal"
import { describeChangeFailure, feedName } from "./feed-words"
import type { Feed } from "./feeds-source"
import { useFeedsSource } from "./use-feeds-source"

/** Ends the subscription, after a question. */
export function FeedEnd({ feed }: { readonly feed: Feed }) {
  const source = useFeedsSource()
  const navigate = useNavigate()
  const nothing = useRef<HTMLElement>(null)
  const removal = useRemoval<Feed>({
    async remove({ feed_id }) {
      await untilGone(source.end(feed_id))
      return ""
    },
    onGone: () => void navigate("/feeds"),
    describe: (failure) =>
      describeChangeFailure(failure, {
        refused: "The subscription did not end.",
        unknown: "the subscription ended",
      }),
  })
  return (
    <Card title="End">
      <Button
        className="self-start"
        onClick={() => removal.ask(feed)}
        variant="destructive"
      >
        End the subscription…
      </Button>
      <RemovalDialog
        labels={{
          keep: "Keep the subscription",
          remove: "End the subscription",
          pending: "Ending the subscription…",
        }}
        outcomeRef={nothing}
        removal={removal}
        title={`End the subscription to ${feedName(feed)}?`}
      >
        Ratatoskr reads the feed no more and forgets its list of entries. What
        was saved from it stays in your archive, and what is being saved goes
        on.
      </RemovalDialog>
    </Card>
  )
}
