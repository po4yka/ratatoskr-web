import { Button } from "@/components/ui/button"

/** Whether the reader sees the branch that the provider showed. */
export function ShownBranch({
  name,
  hasMore,
  isLoaded,
  isOpen,
  onOpen,
}: {
  readonly name: string
  readonly hasMore: boolean
  readonly isLoaded: boolean
  readonly isOpen: boolean
  readonly onOpen: () => void
}) {
  if (!isLoaded)
    // The export can name a message that the list never brings.
    return hasMore ? (
      <p className="text-body text-muted-foreground">
        {`The branch that ${name} showed is not loaded yet.`}
      </p>
    ) : null
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-body text-muted-foreground" role="status">
        {isOpen
          ? `This is the branch that ${name} showed.`
          : `${name} showed another branch.`}
      </p>
      <Button
        className="aria-disabled:opacity-50"
        disabled={isOpen}
        focusableWhenDisabled
        onClick={onOpen}
        size="sm"
        variant="outline"
      >
        {`Open the branch of ${name}`}
      </Button>
    </div>
  )
}
