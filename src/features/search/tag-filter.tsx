import { useCallback } from "react"
import { SelectField } from "@/components/select-field"
import { Button } from "@/components/ui/button"
import type { ItemPage, TagSummary } from "@/features/organize/organize-source"
import { useList } from "@/features/organize/use-list"
import { useOrganizeSource } from "@/features/organize/use-organize-source"

/** What the choice lacks, when the tags are many or did not load. */
function ListNotes({
  list: { value, hasFailed, refresh },
}: {
  readonly list: ReturnType<typeof useList<ItemPage<TagSummary>>>
}) {
  return (
    <>
      {value?.has_more ? (
        <p className="text-caption text-muted-foreground">
          The first 100 tags. The Tags page has all.
        </p>
      ) : null}
      {hasFailed ? (
        <>
          <p className="text-caption text-destructive">
            The tags could not load.
          </p>
          <Button onClick={refresh} size="sm" variant="outline">
            Load the tags again
          </Button>
        </>
      ) : null}
    </>
  )
}

/** The choice of one tag. The address can hold a tag that the list lacks. */
export function TagFilter({
  tag,
  onChange,
}: {
  readonly tag: string | null
  readonly onChange: (tag: string | null) => void
}) {
  const source = useOrganizeSource().tags
  const list = useList(
    useCallback((signal: AbortSignal) => source.choices(signal), [source])
  )
  const tags = list.value?.items ?? []
  const isUnlisted = tag !== null && !tags.some(({ tag_id }) => tag_id === tag)

  return (
    <div className="flex min-w-0 flex-col items-start gap-1.5">
      <SelectField
        label="Tag"
        onChange={(next) => onChange(next || null)}
        value={tag ?? ""}
      >
        <option value="">With and without a tag</option>
        {isUnlisted ? (
          <option value={tag}>
            {list.pending ? "Loading the tag" : "A tag not in this list"}
          </option>
        ) : null}
        {tags.map(({ tag_id, name }) => (
          <option key={tag_id} value={tag_id}>
            {name}
          </option>
        ))}
      </SelectField>
      <ListNotes list={list} />
    </div>
  )
}
