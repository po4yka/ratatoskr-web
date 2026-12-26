import { useCallback } from "react"
import { useSearchParams } from "react-router"
import { Card } from "@/components/card"
import { CursorList } from "@/components/cursor-list"
import { SelectField } from "@/components/select-field"
import { Button } from "@/components/ui/button"
import { useCursorList } from "@/lib/use-cursor-list"
import { EntryRow } from "./entry-row"
import { CHOICES, isEntryState } from "./entry-words"
import { describeFeedsFailure } from "./feed-words"
import type { Feed } from "./feeds-source"
import { useFeedsSource } from "./use-feeds-source"

/** What Platform saw in the feed, the newest first, all of it or one state. */
export function EntriesSection({ feed }: { readonly feed: Feed }) {
  const { feed_id: id } = feed
  const source = useFeedsSource()
  const [parameters, setParameters] = useSearchParams()
  const asked = parameters.get("entries")
  const state = isEntryState(asked) ? asked : null
  const list = useCursorList(
    useCallback(
      (cursor: string | null, signal: AbortSignal) =>
        source.entries(id, { state, cursor, signal }),
      [source, id, state]
    ),
    true
  )
  return (
    <Card title="Entries">
      <div className="flex flex-wrap items-end gap-3">
        <SelectField
          label="Which entries"
          onChange={(entries) =>
            setParameters(entries === "" ? {} : { entries }, { replace: true })
          }
          value={state ?? ""}
        >
          <option value="">All</option>
          {Object.entries(CHOICES).map(([value, words]) => (
            <option key={value} value={value}>
              {words}
            </option>
          ))}
        </SelectField>
        <Button
          disabled={list.pending}
          focusableWhenDisabled
          onClick={list.refresh}
          variant="outline"
        >
          Refresh the entries
        </Button>
      </div>
      <p className="text-caption text-muted-foreground">
        An entry that waits is saved when the bounds of the day allow it. An
        entry that you save yourself counts for no bound.
      </p>
      <CursorList
        describe={(failure) =>
          describeFeedsFailure(failure, "The entries could not load.")
        }
        empty="No entry is here."
        label="Entries"
        list={list}
      >
        {(entry) => (
          <EntryRow feedId={id} key={entry.entry_id} listed={entry} />
        )}
      </CursorList>
    </Card>
  )
}
