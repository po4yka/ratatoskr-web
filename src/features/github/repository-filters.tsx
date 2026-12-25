import { LoadedSelect } from "@/components/loaded-select"
import { SelectField } from "@/components/select-field"
import { useList } from "@/lib/use-list"
import type { RepositoryFilters as Filters } from "./github-source"
import { useGithubSource } from "./use-github-source"

/** The filters of the listing. */
export function RepositoryFilters({
  filters: { relation, list },
  onChange,
}: {
  readonly filters: Filters
  readonly onChange: (change: Partial<Filters>) => void
}) {
  const lists = useList(useGithubSource().lists)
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
      <LoadedSelect
        any="In any list or in none"
        label="Star list"
        list={lists}
        noun="star list"
        onChange={(next) => onChange({ list: next })}
        value={list}
      />
    </div>
  )
}
