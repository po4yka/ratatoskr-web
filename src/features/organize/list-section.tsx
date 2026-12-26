import type { ReactNode } from "react"
import { Pager } from "@/components/pager"
import { Button } from "@/components/ui/button"
import type { ItemPage } from "./organize-source"
import type { useList } from "@/lib/use-list"

/** A page of a list with its states: loading, failed, empty and stale. */
export function ListSection<Item>({
  list: { value, failure, hasFailed, pending, refresh },
  label,
  empty,
  page,
  onPage,
  describe,
  children,
}: {
  readonly list: ReturnType<typeof useList<ItemPage<Item>>>
  /** What the list holds, in the plural. */
  readonly label: string
  readonly empty: string
  readonly page: number
  readonly onPage: (page: number) => void
  readonly describe: (failure: unknown, fallback: string) => string
  readonly children: (item: Item) => ReactNode
}) {
  const things = label.toLowerCase()
  return (
    <>
      {pending && value === null ? (
        <p role="status">{`Loading the ${things}`}</p>
      ) : null}
      {hasFailed ? (
        <section
          className="flex flex-col items-start gap-4 rounded-xl border border-destructive/30 bg-card p-5"
          role="alert"
        >
          <p className="text-body text-destructive">
            {describe(failure, `The ${things} could not load.`)}
            {value === null ? null : " This list can be out of date."}
          </p>
          <Button onClick={refresh} variant="outline">
            Try again
          </Button>
        </section>
      ) : null}
      {value === null ? null : (
        <>
          {value.items.length === 0 ? (
            <p className="text-body">
              {page > 1 ? "Nothing is on this page any more." : empty}
            </p>
          ) : (
            <ul aria-label={label} className="flex flex-col gap-3">
              {value.items.map(children)}
            </ul>
          )}
          <Pager
            hasMore={value.has_more}
            label={`${label} pagination`}
            onPage={onPage}
            page={page}
          />
        </>
      )}
    </>
  )
}
