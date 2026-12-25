import { SelectField } from "@/components/select-field"
import { Button } from "@/components/ui/button"
import { useList } from "@/lib/use-list"
import type { RepositoryFilters as Filters } from "./github-source"
import { useGithubSource } from "./use-github-source"

/** The choice of a star list. The address can hold a list that is not here. */
function StarListField({
  list,
  onChange,
}: {
  readonly list: string | null
  readonly onChange: (list: string | null) => void
}) {
  const source = useGithubSource()
  const { value, pending, hasFailed, refresh } = useList(source.lists)
  const lists = value?.items ?? []
  const isUnlisted = list !== null && !lists.some(({ id }) => id === list)
  return (
    <>
      <SelectField
        label="Star list"
        onChange={(next) => onChange(next || null)}
        value={list ?? ""}
      >
        <option value="">In any list or in none</option>
        {isUnlisted ? (
          <option value={list}>
            {pending ? "Loading the list" : "A list not in this choice"}
          </option>
        ) : null}
        {lists.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </SelectField>
      {hasFailed ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-caption text-destructive">
            The star lists could not load.
          </p>
          <Button onClick={refresh} size="sm" variant="outline">
            Load the lists again
          </Button>
        </div>
      ) : null}
    </>
  )
}

/** The filters of the listing. */
export function RepositoryFilters({
  filters: { relation, list },
  onChange,
}: {
  readonly filters: Filters
  readonly onChange: (change: Partial<Filters>) => void
}) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <SelectField
        label="Relation"
        onChange={(next) =>
          onChange({ relation: (next || null) as Filters["relation"] })
        }
        value={relation ?? ""}
      >
        <option value="">Starred, tracked or in a list</option>
        <option value="starred">Starred</option>
        <option value="tracked">Tracked</option>
      </SelectField>
      <StarListField
        list={list}
        onChange={(next) => onChange({ list: next })}
      />
    </div>
  )
}
