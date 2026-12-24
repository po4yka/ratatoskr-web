import { useRef, useState } from "react"
import { Link } from "react-router"
import { Button } from "@/components/ui/button"
import { ChangeOutcome } from "@/features/organize/change-outcome"
import { NameForm } from "@/features/organize/name-form"
import type { Tag } from "@/features/organize/organize-source"
import { useChange } from "@/features/organize/use-change"
import { useOrganizeSource } from "@/features/organize/use-organize-source"
import {
  describeOrganizeFailure,
  untilGone,
} from "@/features/organize/write-failure"
import type { LibraryAnalysis } from "./reader-source"

const NAME_LIMIT = 128

/** The tags of one analysis. A new name makes a new tag. */
export function TagsSection({
  analysis,
}: {
  readonly analysis: LibraryAnalysis
}) {
  const source = useOrganizeSource()
  const [tags, setTags] = useState<readonly Tag[]>(analysis.tags)
  const change = useChange()
  const outcome = useRef<HTMLParagraphElement>(null)
  const id = analysis.analysis_id
  const without = ({ tag_id }: Tag) =>
    tags.filter((tag) => tag.tag_id !== tag_id)

  const add = (name: string) =>
    change.run(
      async () => {
        const { value } = await source.tags.create(name)
        await source.tag(id, value.tag_id)
        setTags(
          [...without(value), value].sort((one, other) =>
            one.name.localeCompare(other.name)
          )
        )
        return `The document has the tag ${value.name}.`
      },
      (failure) =>
        describeOrganizeFailure(failure, {
          thing: "tag",
          refused: "The document did not get the tag.",
          unknown: "the document has the tag",
        })
    )

  async function takeOff(tag: Tag) {
    const stands = await change.run(
      async () => {
        await untilGone(source.untag(id, tag.tag_id))
        setTags(without(tag))
        return `The document does not have the tag ${tag.name} any more.`
      },
      (failure) =>
        describeOrganizeFailure(failure, {
          thing: "tag",
          refused: "The tag was not taken off.",
          unknown: "the tag was taken off",
        })
    )
    // The button that had the focus is gone with its tag.
    if (stands) outcome.current?.focus()
  }

  return (
    <section
      aria-labelledby="document-tags"
      className="flex min-w-0 flex-col gap-3"
    >
      <h2 className="text-heading-sm font-semibold" id="document-tags">
        Tags
      </h2>
      {tags.length === 0 ? (
        <p className="text-body text-muted-foreground">
          This document has no tag.
        </p>
      ) : (
        <ul aria-label="Tags" className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <li
              className="flex min-w-0 items-center gap-2 rounded-lg border border-border bg-card py-1 pr-1 pl-3"
              key={tag.tag_id}
            >
              <Link
                className="inline-flex min-h-7 min-w-0 items-center text-body break-words underline-offset-4 hover:underline"
                to={`/?tag=${encodeURIComponent(tag.tag_id)}`}
              >
                {tag.name}
              </Link>
              <Button
                aria-label={`Take off the tag ${tag.name}`}
                disabled={change.pending}
                focusableWhenDisabled
                onClick={() => void takeOff(tag)}
                size="sm"
                variant="outline"
              >
                Take off
              </Button>
            </li>
          ))}
        </ul>
      )}
      <NameForm
        label="Add a tag"
        limit={NAME_LIMIT}
        onSubmit={add}
        pending={change.pending}
        submitLabel="Add the tag"
      />
      <ChangeOutcome change={change} focusRef={outcome} />
    </section>
  )
}
