import { useCallback, useRef } from "react"
import { Link, useNavigate } from "react-router"
import type { ApiError } from "@/api/gateway/errors"
import { RemovalDialog } from "@/components/removal-dialog"
import { Button } from "@/components/ui/button"
import { ChangeOutcome } from "@/features/organize/change-outcome"
import { ListSection } from "@/features/organize/list-section"
import { Rename } from "@/features/organize/rename"
import { useList } from "@/lib/use-list"
import { useOrganizeSource } from "@/features/organize/use-organize-source"
import {
  describeOrganizeFailure,
  untilGone,
} from "@/features/organize/write-failure"
import { documentCount } from "@/lib/document-count"
import { describeLibraryFailure } from "@/lib/library-failure"
import { usePageNumber } from "@/lib/use-page-number"
import { useRemoval } from "@/lib/use-removal"
import { CollectionRow } from "./collection-row"
import { NAME_LIMIT } from "./name-limit"
import { usePlacement } from "./use-placement"

/** The server refuses an id that is not one with `400`, an unknown one with `404`. */
function isMissing(failure: unknown): boolean {
  const { kind } = (failure ?? {}) as Partial<ApiError>
  return kind === "not-found" || kind === "invalid"
}

function headingOf(name: string | undefined, missing: boolean): string {
  return missing ? "No such collection" : (name ?? "Collection")
}

/** The name with what a user can do to the whole collection. */
function CollectionActions({
  collectionId,
  name,
  onRenamed,
}: {
  readonly collectionId: string
  readonly name: string
  readonly onRenamed: () => void
}) {
  const source = useOrganizeSource().collections
  const navigate = useNavigate()
  const nothing = useRef<HTMLElement>(null)
  const removal = useRemoval<string>({
    async remove(id) {
      await untilGone(source.remove(id))
      return ""
    },
    onGone: () => void navigate("/collections"),
    describe: (failure) =>
      describeOrganizeFailure(failure, {
        thing: "collection",
        refused: "The collection was not deleted.",
        unknown: "the collection was deleted",
      }),
  })
  return (
    <div className="flex flex-wrap items-start gap-2">
      <Rename
        limit={NAME_LIMIT}
        name={name}
        onRename={async (next) => {
          await source.rename(collectionId, next)
          onRenamed()
        }}
        thing="collection"
      />
      <Button onClick={() => removal.ask(collectionId)} variant="destructive">
        Delete the collection…
      </Button>
      <RemovalDialog
        labels={{
          keep: "Keep the collection",
          remove: "Delete the collection",
          pending: "Deleting the collection…",
        }}
        outcomeRef={nothing}
        removal={removal}
        title={`Delete the collection ${name}?`}
      >
        Its list and its order are deleted. The documents stay in your archive.
      </RemovalDialog>
    </div>
  )
}

/** One collection with its documents in the order of the user. */
export function CollectionPage({
  collectionId,
}: {
  readonly collectionId: string
}) {
  const source = useOrganizeSource()
  const { page, setPage } = usePageNumber()
  const list = useList(
    useCallback(
      (signal: AbortSignal) =>
        source.collection(collectionId, { page, signal }),
      [source, collectionId, page]
    )
  )
  const outcome = useRef<HTMLParagraphElement>(null)
  const { change, move, takeOut } = usePlacement(source, {
    collectionId,
    refresh: list.refresh,
    outcome,
  })
  const missing = isMissing(list.failure)
  const { value } = list
  const last = value?.has_more ? null : value?.items.at(-1)

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
      <Link
        className="inline-flex min-h-7 items-center self-start text-body underline underline-offset-4"
        to="/collections"
      >
        All collections
      </Link>
      {/* One heading for all states: it has the focus since the navigation. */}
      <h1 className="text-heading-sm font-semibold break-words">
        {headingOf(value?.name, missing)}
      </h1>
      {missing ? (
        <p className="text-body">
          You have no collection at this address. It can be deleted, or it
          belongs to another user.
        </p>
      ) : (
        <>
          {value === null ? null : (
            <>
              <p className="text-body text-muted-foreground">
                {documentCount(value.item_count)}
              </p>
              <CollectionActions
                collectionId={collectionId}
                name={value.name}
                onRenamed={list.refresh}
              />
            </>
          )}
          <ChangeOutcome change={change} focusRef={outcome} />
          <ListSection
            describe={describeLibraryFailure}
            empty="This collection has no document. Open a document to put it in here."
            label="Documents"
            list={list}
            onPage={setPage}
            page={page}
          >
            {(item) => (
              <CollectionRow
                isLast={item === last}
                item={item}
                key={item.analysis_id ?? `source ${item.document_id}`}
                onMove={move}
                onTakeOut={(placed) => void takeOut(placed)}
                pending={change.pending}
              />
            )}
          </ListSection>
        </>
      )}
    </section>
  )
}
