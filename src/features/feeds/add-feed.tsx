import { useId, useState } from "react"
import { Card } from "@/components/card"
import { PlainLink } from "@/components/plain-link"
import { SelectField } from "@/components/select-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { describeAddFailure, feedName } from "./feed-words"
import type { feedsSource } from "./feeds-source"

type Source = ReturnType<typeof feedsSource>
type Added = Awaited<ReturnType<Source["add"]>>

/** The words for 0 to 5 entries. */
const NEWEST = [
  "None",
  "The newest one",
  "The newest 2",
  "The newest 3",
  "The newest 4",
  "The newest 5",
]

function useAdding(source: Source, onAdded: () => void) {
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [added, setAdded] = useState<Added | null>(null)

  /** Answers whether the subscription stands. */
  async function add(address: string, newest: number): Promise<boolean> {
    if (pending) return false
    setPending(true)
    setProblem(null)
    setAdded(null)
    try {
      setAdded(await source.add({ address, capture_newest: newest }))
      onAdded()
      return true
    } catch (failure) {
      setProblem(describeAddFailure(failure))
      return false
    } finally {
      setPending(false)
    }
  }
  return { pending, problem, added, add }
}

function Outcome({ added: { feed, isNew } }: { readonly added: Added }) {
  const name = feedName(feed)
  return (
    <>
      <p className="text-body break-words" role="status">
        {isNew
          ? `You follow ${name} now. Ratatoskr reads it next.`
          : `You follow ${name} already. Nothing changed.`}
      </p>
      <PlainLink to={`/feeds/${feed.feed_id}`}>Open the feed</PlainLink>
    </>
  )
}

/** Takes the address of a feed or of a site. The server checks it. */
export function AddFeed({
  source,
  isSaving,
  onAdded,
}: {
  readonly source: Source
  /** Whether this installation saves entries without a click. */
  readonly isSaving: boolean
  readonly onAdded: () => void
}) {
  const id = useId()
  const { pending, problem, added, add } = useAdding(source, onAdded)
  const [address, setAddress] = useState("")
  const [newest, setNewest] = useState("0")

  return (
    <Card title="Follow a feed">
      {isSaving ? (
        <p className="text-body">
          Every new entry is saved without a further step, within the bounds of
          a day. Each saved entry can cost an analysis.
        </p>
      ) : null}
      <form
        className="flex flex-col items-start gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          void add(address.trim(), isSaving ? Number(newest) : 0).then(
            (isThere) => {
              if (isThere)
                setAddress((current) => (current === address ? "" : current))
            }
          )
        }}
      >
        <div className="flex w-full min-w-0 flex-col gap-1.5">
          <label className="text-caption font-medium" htmlFor={id}>
            Address of a feed or a site
          </label>
          <Input
            aria-describedby={`${id}-help`}
            autoCapitalize="none"
            autoComplete="off"
            id={id}
            inputMode="url"
            maxLength={2048}
            onChange={(event) => setAddress(event.target.value)}
            required
            spellCheck={false}
            value={address}
          />
          <p className="text-caption text-muted-foreground" id={`${id}-help`}>
            An RSS or Atom feed, or a site that has one, such as example.org.
          </p>
        </div>
        {isSaving ? (
          <SelectField
            label="Entries that are there already, to save too"
            onChange={setNewest}
            value={newest}
          >
            {NEWEST.map((words, count) => (
              <option key={words} value={count}>
                {words}
              </option>
            ))}
          </SelectField>
        ) : null}
        <Button disabled={pending} focusableWhenDisabled type="submit">
          Follow the feed
        </Button>
      </form>
      {pending ? <p role="status">Sending the address</p> : null}
      {problem === null ? null : (
        <p className="text-body text-destructive" role="alert">
          {problem}
        </p>
      )}
      {added === null ? null : <Outcome added={added} />}
    </Card>
  )
}
