import type { ReactNode } from "react"
import { Problem } from "@/components/problem"
import { Button } from "@/components/ui/button"
import type { useCursorList } from "@/lib/use-cursor-list"

/** Only the last page can tell that there is nothing. */
function Empty({
  isShown,
  children,
}: {
  readonly isShown: boolean
  readonly children: string
}) {
  return isShown ? <p className="text-body">{children}</p> : null
}

function LoadMore({
  pending,
  onClick,
}: {
  readonly pending: boolean
  readonly onClick: () => void
}) {
  return (
    <Button
      className="self-start aria-disabled:opacity-50"
      disabled={pending}
      focusableWhenDisabled
      onClick={onClick}
      variant="outline"
    >
      Load more
    </Button>
  )
}

type Listing<Item> = ReturnType<typeof useCursorList<Item>>

/** What stands behind the entries: loading, a failure, or the way to more. */
export function CursorFoot<Item>({
  list: { failure, hasFailed, pending, hasMore, more },
  label,
  describe,
  onMore = more,
}: {
  readonly list: Listing<Item>
  readonly label: string
  readonly describe: (failure: unknown) => string
  readonly onMore?: () => void
}) {
  return (
    <>
      {pending ? (
        <p role="status">{`Loading the ${label.toLowerCase()}`}</p>
      ) : null}
      {hasFailed ? (
        <Problem onRetry={onMore}>{describe(failure)}</Problem>
      ) : null}
      {hasMore && !hasFailed ? (
        <LoadMore onClick={onMore} pending={pending} />
      ) : null}
    </>
  )
}

/** A listing that grows, with its states: loading, failed, empty and partial. */
export function CursorList<Item>({
  list,
  label,
  empty,
  describe,
  children,
}: {
  readonly list: Listing<Item>
  /** What the list holds, in the plural. */
  readonly label: string
  readonly empty: string
  readonly describe: (failure: unknown) => string
  readonly children: (item: Item) => ReactNode
}) {
  const { items, isLoaded, hasMore, hasRestarted } = list
  const hasItems = items.length > 0
  return (
    <>
      {hasRestarted ? (
        <p className="text-caption text-muted-foreground" role="status">
          The list changed, so it starts again.
        </p>
      ) : null}
      <Empty isShown={isLoaded && !hasItems && !hasMore}>{empty}</Empty>
      {hasItems ? (
        <ul aria-label={label} className="flex flex-col gap-3">
          {items.map(children)}
        </ul>
      ) : null}
      <CursorFoot describe={describe} label={label} list={list} />
    </>
  )
}
