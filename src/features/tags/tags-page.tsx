import { useCallback, useRef } from "react"
import { Link } from "react-router"
import { RemovalDialog } from "@/components/removal-dialog"
import { Button } from "@/components/ui/button"
import { ChangeOutcome } from "@/features/organize/change-outcome"
import { ListSection } from "@/features/organize/list-section"
import { NameForm } from "@/features/organize/name-form"
import type { TagSummary } from "@/features/organize/organize-source"
import { Rename } from "@/features/organize/rename"
import { useChange } from "@/features/organize/use-change"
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

const NAME_LIMIT = 128

function TagRow({
  tag,
  onRename,
  onDelete,
}: {
  readonly tag: TagSummary
  readonly onRename: (name: string) => Promise<unknown>
  readonly onDelete: () => void
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-5 shadow-subtle">
      <div className="flex min-w-0 flex-col gap-1">
        <Link
          className="inline-flex min-h-7 items-center text-body font-medium break-words underline-offset-4 hover:underline"
          to={`/?tag=${encodeURIComponent(tag.tag_id)}`}
        >
          {tag.name}
        </Link>
        <p className="text-caption text-muted-foreground">
          {documentCount(tag.item_count)}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Rename
          limit={NAME_LIMIT}
          name={tag.name}
          onRename={onRename}
          thing="tag"
        />
        <Button
          aria-label={`Delete ${tag.name}`}
          onClick={onDelete}
          variant="outline"
        >
          Delete
        </Button>
      </div>
    </li>
  )
}

/** `/tags`: the tags of the user, by name. */
export default function TagsPage() {
  const source = useOrganizeSource().tags
  const { page, setPage } = usePageNumber()
  const list = useList(
    useCallback(
      (signal: AbortSignal) => source.page(page, signal),
      [source, page]
    )
  )
  const change = useChange()
  const outcome = useRef<HTMLParagraphElement>(null)
  const removal = useRemoval<TagSummary>({
    async remove({ tag_id, name }) {
      await untilGone(source.remove(tag_id))
      return `The tag ${name} is deleted.`
    },
    onGone(_, sentence) {
      change.say(sentence)
      list.refresh()
    },
    describe: (failure) =>
      describeOrganizeFailure(failure, {
        thing: "tag",
        refused: "The tag was not deleted.",
        unknown: "the tag was deleted",
      }),
  })

  const create = (name: string) =>
    change.run(
      async () => {
        const { value, isNew } = await source.create(name)
        list.refresh()
        return isNew
          ? `The tag ${value.name} is created.`
          : `You already have the tag ${value.name}.`
      },
      (failure) =>
        describeOrganizeFailure(failure, {
          thing: "tag",
          refused: "The tag was not created.",
          unknown: "the tag was created",
        })
    )

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-heading-sm font-semibold">Tags</h1>
      <NameForm
        label="New tag"
        limit={NAME_LIMIT}
        onSubmit={create}
        pending={change.pending}
        submitLabel="Create the tag"
      />
      <ChangeOutcome change={change} focusRef={outcome} />
      <ListSection
        describe={describeLibraryFailure}
        empty="You have no tag."
        label="Tags"
        list={list}
        onPage={setPage}
        page={page}
      >
        {(tag) => (
          <TagRow
            key={tag.tag_id}
            onDelete={() => removal.ask(tag)}
            onRename={async (name) => {
              await source.rename(tag.tag_id, name)
              list.refresh()
            }}
            tag={tag}
          />
        )}
      </ListSection>
      <RemovalDialog
        labels={{
          keep: "Keep the tag",
          remove: "Delete the tag",
          pending: "Deleting the tag…",
        }}
        outcomeRef={outcome}
        removal={removal}
        title={`Delete the tag ${removal.item?.name ?? ""}?`}
      >
        {`It is taken off from ${documentCount(removal.item?.item_count ?? 0)}. The documents stay in your archive.`}
      </RemovalDialog>
    </section>
  )
}
