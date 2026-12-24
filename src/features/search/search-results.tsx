import { Link } from "react-router"
import { Pager } from "@/components/pager"
import type { LibraryItem, LibraryPage } from "./search-source"
import type { SearchState } from "./search-state"
import { Snippet } from "./snippet"

function emptyText({ query, read, tag, page }: SearchState): [string, string] {
  if (page > 1)
    return ["No results on this page", "Go back to an earlier page."]
  if (query !== "" || read !== null || tag !== null)
    return ["No results", "Try another text, read state or tag."]
  return [
    "Your archive is empty",
    "What you capture appears here after its analysis.",
  ]
}

function Empty({ state }: { readonly state: SearchState }) {
  const [title, advice] = emptyText(state)
  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-subtle">
      <h2 className="text-subheading font-semibold">{title}</h2>
      <p className="mt-2 text-body text-muted-foreground">{advice}</p>
    </section>
  )
}

function Result({ item }: { readonly item: LibraryItem }) {
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-border bg-card p-5 shadow-subtle">
      <Link
        className="inline-flex min-h-7 items-center self-start text-subheading font-semibold break-words underline-offset-4 hover:underline"
        to={`/documents/${encodeURIComponent(item.analysis_id)}`}
      >
        {item.title}
      </Link>
      <p className="text-caption text-muted-foreground">
        {item.read_state === "read" ? "Read" : "Unread"}
      </p>
      {item.snippet ? <Snippet text={item.snippet} /> : null}
    </li>
  )
}

/** One page of results. The server counts no total, only whether it has more. */
export function SearchResults({
  page,
  state,
  onPage,
}: {
  readonly page: LibraryPage
  readonly state: SearchState
  readonly onPage: (page: number) => void
}) {
  return (
    <>
      {page.items.length === 0 ? (
        <Empty state={state} />
      ) : (
        <ul aria-label="Search results" className="flex flex-col gap-3">
          {page.items.map((item) => (
            <Result item={item} key={item.analysis_id} />
          ))}
        </ul>
      )}
      <Pager
        hasMore={page.has_more}
        label="Search pagination"
        onPage={onPage}
        page={state.page}
      />
    </>
  )
}
