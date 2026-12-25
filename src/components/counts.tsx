import { spaced } from "@/lib/words"

/** Named counts of a report, as a line of facts. */
export function Counts({
  label,
  counts,
}: {
  readonly label: string
  readonly counts: Readonly<Record<string, number>>
}) {
  return (
    <ul
      aria-label={label}
      className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted-foreground"
    >
      {Object.entries(counts).map(([name, count]) => (
        <li key={name}>{`${spaced(name)}: ${count.toLocaleString()}`}</li>
      ))}
    </ul>
  )
}
