import { SelectField } from "@/components/select-field"
import { Button } from "@/components/ui/button"
import type { CursorPage } from "@/lib/cursor-page"
import type { useList } from "@/lib/use-list"

interface Option {
  readonly id: string
  readonly name: string
}

/** A choice of one loaded record. The address can hold one that is not here. */
export function LoadedSelect({
  label,
  any,
  noun,
  list: { value: page, pending, hasFailed, refresh },
  value,
  onChange,
}: {
  readonly label: string
  /** The text for no choice. */
  readonly any: string
  /** What the choice holds, in the singular. */
  readonly noun: string
  readonly list: ReturnType<typeof useList<CursorPage<Option>>>
  readonly value: string | null
  readonly onChange: (value: string | null) => void
}) {
  const options = page?.items ?? []
  const isUnlisted = value !== null && !options.some(({ id }) => id === value)
  return (
    <>
      <SelectField
        label={label}
        onChange={(next) => onChange(next || null)}
        value={value ?? ""}
      >
        <option value="">{any}</option>
        {isUnlisted ? (
          <option value={value}>
            {pending ? `Loading the ${noun}` : `A ${noun} not in this choice`}
          </option>
        ) : null}
        {options.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </SelectField>
      {hasFailed ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-caption text-destructive">
            {`The ${noun}s could not load.`}
          </p>
          <Button onClick={refresh} size="sm" variant="outline">
            {`Load the ${noun}s again`}
          </Button>
        </div>
      ) : null}
    </>
  )
}
