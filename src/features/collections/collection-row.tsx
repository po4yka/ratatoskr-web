import { Link } from "react-router"
import { Button } from "@/components/ui/button"
import type { CollectionItem } from "@/features/organize/organize-source"

export interface PlacedItem {
  readonly analysisId: string
  readonly title: string
  readonly position: number
}

const titleOf = ({ title }: CollectionItem) =>
  title?.trim() || "Document without a title"

/** One document of a collection with the controls of its place. */
export function CollectionRow({
  item,
  isLast,
  pending,
  onMove,
  onTakeOut,
}: {
  readonly item: CollectionItem
  readonly isLast: boolean
  readonly pending: boolean
  readonly onMove: (item: PlacedItem, position: number) => void
  readonly onTakeOut: (item: PlacedItem) => void
}) {
  const title = titleOf(item)
  const { analysis_id: analysisId, position } = item
  if (!analysisId)
    return (
      <li className="flex flex-col gap-1 rounded-xl border border-border bg-card p-5 shadow-subtle">
        <p className="text-body font-medium break-words">{title}</p>
        <p className="text-caption text-muted-foreground">
          This source has no analysis, so there is nothing to open.
        </p>
      </li>
    )

  const placed = { analysisId, title, position }
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-5 shadow-subtle">
      <div className="flex min-w-0 flex-col gap-1">
        <Link
          className="inline-flex min-h-7 items-center text-body font-medium break-words underline-offset-4 hover:underline"
          to={`/documents/${encodeURIComponent(analysisId)}`}
        >
          {title}
        </Link>
        <p className="text-caption text-muted-foreground">
          {item.read_state === "read" ? "Read" : "Unread"}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          aria-label={`Move ${title} up`}
          disabled={pending || position === 0}
          className="aria-disabled:opacity-50"
          focusableWhenDisabled
          onClick={() => onMove(placed, position - 1)}
          variant="outline"
        >
          Up
        </Button>
        <Button
          aria-label={`Move ${title} down`}
          disabled={pending || isLast}
          className="aria-disabled:opacity-50"
          focusableWhenDisabled
          onClick={() => onMove(placed, position + 1)}
          variant="outline"
        >
          Down
        </Button>
        <Button
          aria-label={`Take out ${title}`}
          disabled={pending}
          className="aria-disabled:opacity-50"
          focusableWhenDisabled
          onClick={() => onTakeOut(placed)}
          variant="outline"
        >
          Take out
        </Button>
      </div>
    </li>
  )
}
