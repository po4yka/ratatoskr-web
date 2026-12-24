import { useEffect, useMemo, useState } from "react"
import { useLocation, useNavigate } from "react-router"
import { useGateway } from "@/api/gateway/context"
import type { HttpApiError } from "@/api/gateway/errors"
import { Button } from "@/components/ui/button"
import { describeLibraryFailure } from "@/lib/library-failure"
import { SearchControls } from "./search-controls"
import { SearchResults } from "./search-results"
import { searchLibrary, type LibraryPage } from "./search-source"
import { parseSearchState, searchHref, type SearchState } from "./search-state"

type Load =
  | { readonly kind: "ready"; readonly page: LibraryPage }
  | { readonly kind: "failed"; readonly text: string }

function problemOf(failure: unknown): string {
  const { status } = (failure ?? {}) as Partial<HttpApiError>
  return status === 400
    ? "The server does not accept this search. Change the text or the page."
    : describeLibraryFailure(failure, "The search could not load.")
}

/** The answer to the search in the address: null while it is on its way. */
function useSearch(state: SearchState, visit: string) {
  const gateway = useGateway()
  const [attempt, setAttempt] = useState(0)
  const key = `${visit} ${attempt}`
  const [answer, setAnswer] = useState<{ key: string; load: Load } | null>(null)

  useEffect(() => {
    const request = new AbortController()
    const settle = (load: Load) => {
      if (!request.signal.aborted) setAnswer({ key, load })
    }
    searchLibrary(gateway, { state, signal: request.signal }).then(
      (page) =>
        settle(
          page === undefined
            ? { kind: "failed", text: "The search could not load." }
            : { kind: "ready", page }
        ),
      (failure: unknown) => settle({ kind: "failed", text: problemOf(failure) })
    )
    return () => request.abort()
  }, [gateway, state, key])

  return {
    load: answer?.key === key ? answer.load : null,
    retry: () => setAttempt((current) => current + 1),
  }
}

/** `/`: the archive of the user, newest first or by relevance to a text. */
export default function SearchPage() {
  const { search, key } = useLocation()
  const navigate = useNavigate()
  const state = useMemo(() => parseSearchState(search), [search])
  // Each visit asks again, so a result that was read meanwhile says so.
  const { load, retry } = useSearch(state, key)
  const show = (change: Partial<SearchState>) =>
    void navigate(searchHref({ ...state, page: 1, ...change }))

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-heading-sm font-semibold">Search your archive</h1>
      <SearchControls onChange={show} pending={load === null} state={state} />
      {load === null ? <p role="status">Loading the results</p> : null}
      {load?.kind === "failed" ? (
        <section
          className="flex flex-col items-start gap-4 rounded-xl border border-destructive/30 bg-card p-5"
          role="alert"
        >
          <p className="text-body text-destructive">{load.text}</p>
          <Button onClick={retry} variant="outline">
            Try again
          </Button>
        </section>
      ) : null}
      {load?.kind === "ready" ? (
        <SearchResults
          onPage={(page) => show({ page })}
          page={load.page}
          state={state}
        />
      ) : null}
    </section>
  )
}
