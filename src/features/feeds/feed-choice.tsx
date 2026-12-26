import { useId, useState } from "react"
import { Card } from "@/components/card"
import { Button } from "@/components/ui/button"
import { wordsFor } from "@/lib/words"
import { ChangeState } from "./change-state"
import type { Feed } from "./feeds-source"
import { useChange } from "./use-change"

const FORMATS = new Map([
  ["rss", "RSS"],
  ["atom", "Atom"],
  ["rdf", "RDF"],
  ["json", "JSON"],
])

type Candidate = Feed["candidates"][number]

/** The words of one choice. The address tells two without a title apart. */
function CandidateText({
  candidate: { url, title, format },
}: {
  readonly candidate: Candidate
}) {
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="text-body font-medium wrap-anywhere">
        {title?.trim() || "Feed without a title"}
      </span>{" "}
      {format == null ? null : (
        <>
          <span className="text-caption">{wordsFor(FORMATS, format)}</span>{" "}
        </>
      )}
      <span className="text-caption wrap-anywhere text-muted-foreground">
        {url}
      </span>
    </span>
  )
}

/** The feeds that a site names. The user takes one of them. */
export function FeedChoice({
  feed: { feed_id, candidates },
  onChanged,
}: {
  readonly feed: Feed
  readonly onChanged: (feed: Feed) => void
}) {
  const name = useId()
  const change = useChange(feed_id, onChanged)
  const { pending } = change
  const [chosen, setChosen] = useState<string | null>(null)
  return (
    <Card title="Choose a feed">
      <form
        className="flex flex-col items-start gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (chosen !== null) void change.change({ feed_url: chosen })
        }}
      >
        <fieldset className="flex w-full min-w-0 flex-col gap-3">
          <legend className="mb-3 text-body">Which feed do you want?</legend>
          {candidates.map((candidate) => (
            <label
              className="flex min-w-0 items-start gap-3 rounded-lg border border-border p-3"
              key={candidate.url}
            >
              <input
                checked={chosen === candidate.url}
                className="size-6 shrink-0 accent-primary"
                name={name}
                onChange={() => setChosen(candidate.url)}
                // Shadscan sees the rule only with a value.
                required={true}
                type="radio"
              />
              <CandidateText candidate={candidate} />
            </label>
          ))}
        </fieldset>
        <p className="text-caption text-muted-foreground">
          To follow more than one, add the address of each on the page of the
          feeds.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button disabled={pending} focusableWhenDisabled type="submit">
            {pending ? "Sending the choice…" : "Follow this feed"}
          </Button>
          <Button
            disabled={pending}
            focusableWhenDisabled
            onClick={() => void change.change({ paused: false })}
            type="button"
            variant="outline"
          >
            Look at the address again
          </Button>
        </div>
      </form>
      <ChangeState change={change} />
    </Card>
  )
}
