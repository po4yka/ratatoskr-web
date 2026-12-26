import { useCallback, useState } from "react"
import { Link, useParams } from "react-router"
import { ChangeOutcome } from "@/features/organize/change-outcome"
import { ListSection } from "@/features/organize/list-section"
import { NameForm } from "@/features/organize/name-form"
import type {
  Collection,
  CollectionSummary,
} from "@/features/organize/organize-source"
import { useChange } from "@/features/organize/use-change"
import { useList } from "@/lib/use-list"
import { useOrganizeSource } from "@/features/organize/use-organize-source"
import { describeOrganizeFailure } from "@/features/organize/write-failure"
import { documentCount } from "@/lib/document-count"
import { describeLibraryFailure } from "@/lib/library-failure"
import { usePageNumber } from "@/lib/use-page-number"
import { CollectionPage } from "./collection-page"
import { NAME_LIMIT } from "./name-limit"

const addressOf = ({ collection_id }: Collection) =>
  `/collections/${encodeURIComponent(collection_id)}`
const day = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" })

function CollectionRow({
  collection,
}: {
  readonly collection: CollectionSummary
}) {
  return (
    <li className="flex flex-col gap-1 rounded-xl border border-border bg-card p-5 shadow-subtle">
      <Link
        className="inline-flex min-h-7 items-center self-start text-subheading font-semibold break-words underline-offset-4 hover:underline"
        to={addressOf(collection)}
      >
        {collection.name}
      </Link>
      <p className="text-caption text-muted-foreground">
        {documentCount(collection.item_count)}. Changed{" "}
        <time dateTime={collection.updated_at}>
          {day.format(new Date(collection.updated_at))}
        </time>
        .
      </p>
    </li>
  )
}

function Collections() {
  const source = useOrganizeSource().collections
  const { page, setPage } = usePageNumber()
  const list = useList(
    useCallback(
      (signal: AbortSignal) => source.page(page, signal),
      [source, page]
    )
  )
  const change = useChange()
  const [created, setCreated] = useState<Collection | null>(null)

  const create = (name: string) =>
    change.run(
      async () => {
        const { value, isNew } = await source.create(name)
        setCreated(value)
        list.refresh()
        return isNew
          ? `The collection ${value.name} is created.`
          : `You already have the collection ${value.name}.`
      },
      (failure) =>
        describeOrganizeFailure(failure, {
          thing: "collection",
          refused: "The collection was not created.",
          unknown: "the collection was created",
        })
    )

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-heading-sm font-semibold">Collections</h1>
      <NameForm
        label="New collection"
        limit={NAME_LIMIT}
        onSubmit={create}
        pending={change.pending}
        submitLabel="Create the collection"
      />
      <ChangeOutcome change={change}>
        {created === null ? null : (
          <>
            {" "}
            <Link className="underline" to={addressOf(created)}>
              {`Open ${created.name}`}
            </Link>
          </>
        )}
      </ChangeOutcome>
      <ListSection
        describe={describeLibraryFailure}
        empty="You have no collection."
        label="Collections"
        list={list}
        onPage={setPage}
        page={page}
      >
        {(collection) => (
          <CollectionRow
            collection={collection}
            key={collection.collection_id}
          />
        )}
      </ListSection>
    </section>
  )
}

/** `/collections`, and `/collections/<id>` for one of them. */
export default function CollectionsPage() {
  const { collectionId } = useParams()
  return collectionId === undefined ? (
    <Collections />
  ) : (
    // Nothing of one collection may stay for the next one.
    <CollectionPage collectionId={collectionId} key={collectionId} />
  )
}
