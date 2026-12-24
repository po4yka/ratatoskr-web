import { Button } from "@/components/ui/button"

/** The way through a list whose server counts no total. */
export function Pager({
  label,
  page,
  hasMore,
  onPage,
}: {
  readonly label: string
  readonly page: number
  readonly hasMore: boolean
  readonly onPage: (page: number) => void
}) {
  return (
    <nav aria-label={label} className="flex items-center gap-3">
      <Button
        disabled={page === 1}
        onClick={() => onPage(page - 1)}
        variant="outline"
      >
        Previous
      </Button>
      <p aria-live="polite" className="text-body text-muted-foreground">
        Page {page}
      </p>
      <Button
        disabled={!hasMore}
        onClick={() => onPage(page + 1)}
        variant="outline"
      >
        Next
      </Button>
    </nav>
  )
}
