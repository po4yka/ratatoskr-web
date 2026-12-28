import { useId, useState, type ComponentProps } from "react"
import { Card } from "@/components/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ChangeState } from "./change-state"
import type { Feed, FeedChange } from "./feeds-source"
import { useChange } from "./use-change"

function Field({
  label,
  help,
  ...input
}: { readonly label: string; readonly help: string } & ComponentProps<
  typeof Input
>) {
  const id = useId()
  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      <label className="text-caption font-medium" htmlFor={id}>
        {label}
      </label>
      <Input
        aria-describedby={`${id}-help`}
        autoComplete="off"
        id={id}
        {...input}
      />
      <p className="text-caption text-muted-foreground" id={`${id}-help`}>
        {help}
      </p>
    </div>
  )
}

/** The title and the bound of a feed. Only what the user changed is sent. */
export function FeedSettings({
  feed,
  onChanged,
}: {
  readonly feed: Feed
  readonly onChanged: (feed: Feed) => void
}) {
  const change = useChange(feed.feed_id, onChanged)
  const { pending } = change
  // Null as long as the user typed nothing: then the feed itself counts.
  const [title, setTitle] = useState<string | null>(null)
  const [bound, setBound] = useState<string | null>(null)
  const [outcome, setOutcome] = useState<string | null>(null)

  async function save() {
    const body: FeedChange = {}
    if (title !== null && title.trim() !== (feed.title ?? ""))
      body.title = title.trim()
    if (bound !== null && Number(bound) !== feed.daily_captures)
      body.daily_captures = Number(bound)
    setOutcome(null)
    if (Object.keys(body).length === 0) return setOutcome("Nothing changed.")
    if (!(await change.change(body))) return
    setTitle((current) => (current === title ? null : current))
    setBound((current) => (current === bound ? null : current))
    setOutcome("The settings are saved.")
  }

  return (
    <Card title="Settings">
      <form
        className="flex flex-col items-start gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        <Field
          help="Leave it empty for the title that the feed gives itself."
          label="Title"
          maxLength={300}
          onChange={(event) => setTitle(event.target.value)}
          value={title ?? feed.title ?? ""}
        />
        <Field
          help="1 to 50 without a click, on a day in UTC. All feeds together have a bound too."
          label="Entries to save on a day"
          max={50}
          min={1}
          onChange={(event) => setBound(event.target.value)}
          required
          step={1}
          type="number"
          value={bound ?? feed.daily_captures}
        />
        <Button disabled={pending} focusableWhenDisabled type="submit">
          {pending ? "Saving the settings…" : "Save the settings"}
        </Button>
      </form>
      <ChangeState change={change} />
      {outcome === null ? null : <p role="status">{outcome}</p>}
    </Card>
  )
}
