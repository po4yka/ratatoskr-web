import { useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { isTooLong, type ReadState, type SearchState } from "./search-state"

interface SearchControlsProps {
  readonly state: SearchState
  readonly onChange: (change: Partial<SearchState>) => void
}

/** The search text, which goes out when it is submitted, and the filter. */
export function SearchControls({ state, onChange }: SearchControlsProps) {
  const [tooLong, setTooLong] = useState(false)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = String(new FormData(event.currentTarget).get("q")).trim()
    setTooLong(isTooLong(query))
    if (!isTooLong(query)) onChange({ query })
  }

  return (
    <form
      aria-label="Search the archive"
      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-subtle sm:flex-row sm:items-start"
      onSubmit={submit}
      role="search"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <label className="text-caption font-medium" htmlFor="archive-search">
          Search archive
        </label>
        <Input
          aria-describedby="search-problem"
          aria-invalid={tooLong || undefined}
          defaultValue={state.query}
          id="archive-search"
          // The text of the address wins when it changes, for example by "Back".
          key={state.query}
          name="q"
          type="search"
        />
        {tooLong ? (
          <p
            className="text-caption text-destructive"
            id="search-problem"
            role="alert"
          >
            The text can have at most 512 characters.
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-caption font-medium" htmlFor="read-state">
          Read state
        </label>
        <select
          className="h-8 rounded-lg border border-input bg-background px-2.5 text-body outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          id="read-state"
          onChange={(event) =>
            onChange({ read: (event.target.value || null) as ReadState | null })
          }
          value={state.read ?? ""}
        >
          <option value="">Read and unread</option>
          <option value="unread">Unread</option>
          <option value="read">Read</option>
        </select>
      </div>
      <Button className="sm:mt-6" type="submit">
        Search
      </Button>
    </form>
  )
}
