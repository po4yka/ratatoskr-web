import { useCallback, useMemo } from "react"
import { useLocation, useNavigate, useParams } from "react-router"
import type { ApiError } from "@/api/gateway/errors"
import { CursorList } from "@/components/cursor-list"
import { useCursorList } from "@/lib/use-cursor-list"
import { AccountSection } from "./account-section"
import { filtersHref, parseFilters } from "./filters"
import { describeGithubFailure } from "./github-failure"
import { RepositoryFilters } from "./repository-filters"
import { RepositoryPage } from "./repository-page"
import { RepositoryRow } from "./repository-row"
import { useGithubSource } from "./use-github-source"

/** Only the filter by a star list can lead to a `404`. */
function problemOf(failure: unknown): string {
  return (failure as Partial<ApiError> | null)?.kind === "not-found"
    ? "There is no such star list any more. Choose another one."
    : describeGithubFailure(failure, "The repositories could not load.")
}

function Catalog() {
  const { search } = useLocation()
  const navigate = useNavigate()
  const source = useGithubSource()
  const filters = useMemo(() => parseFilters(search), [search])
  const list = useCursorList(
    useCallback(
      (cursor: string | null, signal: AbortSignal) =>
        source.repositories(filters, { cursor, signal }),
      [source, filters]
    )
  )
  const isFiltered = filters.relation !== null || filters.list !== null

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-heading-sm font-semibold">GitHub</h1>
      <AccountSection />
      <h2 className="text-heading-sm font-semibold">Repositories</h2>
      <RepositoryFilters
        filters={filters}
        onChange={(change) =>
          void navigate(filtersHref({ ...filters, ...change }))
        }
      />
      <CursorList
        describe={problemOf}
        empty={
          isFiltered
            ? "No repository matches these filters."
            : "Your catalog has no repository yet."
        }
        label="Repositories"
        list={list}
      >
        {(repository) => (
          <RepositoryRow key={repository.id} repository={repository} />
        )}
      </CursorList>
    </section>
  )
}

/** `/github`, and `/github/<id>` for one repository. */
export default function GithubPage() {
  const { repositoryId } = useParams()
  return repositoryId === undefined ? (
    <Catalog />
  ) : (
    // Nothing of one repository may stay for the next one.
    <RepositoryPage key={repositoryId} repositoryId={repositoryId} />
  )
}
