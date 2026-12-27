import { useEffect, useRef, useState } from "react"
import { PlainLink } from "@/components/plain-link"
import { Button } from "@/components/ui/button"
import { When } from "@/features/sessions/site-session-group"
import { canSave, entryText, entryTitle } from "./entry-words"
import { describeChangeFailure } from "./feed-words"
import type { FeedEntry } from "./feeds-source"
import { useFeedsSource } from "./use-feeds-source"
import { WebLink } from "./web-link"

/** The entry with the operation that a click began, until the list knows it. */
function useSaving(feedId: string, listed: FeedEntry) {
  const source = useFeedsSource()
  const [begun, setBegun] = useState<Partial<FeedEntry> | null>(null)
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const isListed = begun?.operation_id === listed.operation_id
  const entry = begun === null || isListed ? listed : { ...listed, ...begun }

  async function save() {
    if (pending) return
    setPending(true)
    setProblem(null)
    try {
      const { operation_id, status } = await source.save(
        feedId,
        listed.entry_id
      )
      setBegun({
        state: "captured",
        operation_id,
        operation_status: status,
        analysis_id: null,
        item_removed: false,
      })
    } catch (failure) {
      setProblem(
        describeChangeFailure(failure, {
          refused: "The entry is not being saved.",
          unknown: "the entry is being saved",
        })
      )
    } finally {
      setPending(false)
    }
  }
  return { entry, pending, problem, save }
}

function Way({ entry }: { readonly entry: FeedEntry }) {
  if (entry.analysis_id != null)
    return (
      <PlainLink to={`/documents/${entry.analysis_id}`}>
        Read the analysis
      </PlainLink>
    )
  return entry.operation_id == null || entry.operation_status == null ? null : (
    <PlainLink to={`/operations/${entry.operation_id}`}>
      Open the operation
    </PlainLink>
  )
}

/** One entry: its page, what happened to it, and the way to save it. */
export function EntryRow({
  feedId,
  listed,
}: {
  readonly feedId: string
  readonly listed: FeedEntry
}) {
  const { entry, pending, problem, save } = useSaving(feedId, listed)
  const state = useRef<HTMLParagraphElement>(null)
  const hadFocus = useRef(false)
  const isOpen = canSave(entry)
  // The button goes away with the answer, and the focus must not go with it.
  useEffect(() => {
    if (!isOpen && hadFocus.current) state.current?.focus()
  }, [isOpen])

  return (
    <li className="flex min-w-0 flex-col items-start gap-1 border-t border-border pt-3 first:border-t-0 first:pt-0">
      <div className="max-w-full text-body font-medium">
        <WebLink address={entry.url}>{entryTitle(entry)}</WebLink>
      </div>
      <p className="text-caption text-muted-foreground">
        {entry.published_at == null ? "Seen " : "Published "}
        <When
          none="at an unknown time"
          value={entry.published_at ?? entry.first_seen_at}
        />
      </p>
      <p
        className="rounded-lg text-caption outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        ref={state}
        tabIndex={-1}
      >
        {entryText(entry)}
      </p>
      <Way entry={entry} />
      {isOpen ? (
        <Button
          aria-label={`Save this entry: ${entryTitle(entry)}`}
          disabled={pending}
          focusableWhenDisabled
          onBlur={() => {
            hadFocus.current = false
          }}
          onClick={() => void save()}
          onFocus={() => {
            hadFocus.current = true
          }}
          variant="outline"
        >
          Save this entry
        </Button>
      ) : null}
      {pending ? <p role="status">Sending the request</p> : null}
      {problem === null ? null : (
        <p className="text-body text-destructive" role="alert">
          {problem}
        </p>
      )}
    </li>
  )
}
