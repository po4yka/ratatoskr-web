import { useCallback, useState, type FormEvent } from "react"
import { Link } from "react-router"
import { SelectField } from "@/components/select-field"
import { Button } from "@/components/ui/button"
import { ChangeOutcome } from "@/features/organize/change-outcome"
import type {
  CollectionSummary,
  ItemPage,
} from "@/features/organize/organize-source"
import { useChange } from "@/features/organize/use-change"
import { useList } from "@/features/organize/use-list"
import { useOrganizeSource } from "@/features/organize/use-organize-source"
import { describeOrganizeFailure } from "@/features/organize/write-failure"
import { describeLibraryFailure } from "@/lib/library-failure"

const LINK =
  "inline-flex min-h-7 items-center self-start text-body underline underline-offset-4"

function CollectForm({
  analysisId,
  collections,
}: {
  readonly analysisId: string
  readonly collections: readonly CollectionSummary[]
}) {
  const source = useOrganizeSource()
  const change = useChange()
  const [chosen, setChosen] = useState(collections[0]?.collection_id ?? "")

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = collections.find(
      ({ collection_id }) => collection_id === chosen
    )?.name
    void change.run(
      async () => {
        await source.place(chosen, { analysisId })
        return `The document is in the collection ${name}.`
      },
      (failure) =>
        describeOrganizeFailure(failure, {
          thing: "collection",
          refused: "The document was not put into the collection.",
          unknown: "the document is in the collection",
        })
    )
  }

  return (
    <>
      <form className="flex flex-wrap items-end gap-3" onSubmit={submit}>
        <SelectField label="Collection" onChange={setChosen} value={chosen}>
          {collections.map(({ collection_id, name }) => (
            <option key={collection_id} value={collection_id}>
              {name}
            </option>
          ))}
        </SelectField>
        <Button disabled={change.pending} focusableWhenDisabled type="submit">
          {change.pending ? "Saving…" : "Put into the collection"}
        </Button>
      </form>
      <ChangeOutcome change={change} />
    </>
  )
}

function Choice({
  analysisId,
  collections: { items, has_more },
}: {
  readonly analysisId: string
  readonly collections: ItemPage<CollectionSummary>
}) {
  if (items.length === 0)
    return (
      <>
        <p className="text-body text-muted-foreground">
          You have no collection.
        </p>
        <Link className={LINK} to="/collections">
          Create a collection
        </Link>
      </>
    )
  return (
    <>
      <CollectForm analysisId={analysisId} collections={items} />
      {has_more ? (
        <p className="text-caption text-muted-foreground">
          These are the 100 collections that changed last.
        </p>
      ) : null}
    </>
  )
}

/** Puts one analysis into a collection. No route says which ones have it. */
export function CollectSection({
  analysisId,
}: {
  readonly analysisId: string
}) {
  const source = useOrganizeSource().collections
  const { value, failure, hasFailed, pending, refresh } = useList(
    useCallback((signal: AbortSignal) => source.choices(signal), [source])
  )
  return (
    <section
      aria-labelledby="document-collections"
      className="flex flex-col gap-3"
    >
      <h2 className="text-heading-sm font-semibold" id="document-collections">
        Collections
      </h2>
      {pending ? <p role="status">Loading the collections</p> : null}
      {hasFailed ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-body text-destructive" role="alert">
            {describeLibraryFailure(failure, "The collections could not load.")}
          </p>
          <Button onClick={refresh} variant="outline">
            Load the collections again
          </Button>
        </div>
      ) : null}
      {value === null ? null : (
        <Choice analysisId={analysisId} collections={value} />
      )}
    </section>
  )
}
