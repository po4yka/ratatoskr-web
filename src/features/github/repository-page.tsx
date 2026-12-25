import { useCallback } from "react"
import { Link } from "react-router"
import type { ApiError } from "@/api/gateway/errors"
import { Fact, Facts } from "@/components/facts"
import { Problem } from "@/components/problem"
import { When } from "@/features/sessions/site-session-group"
import { SourceAnalysis } from "@/features/source-analysis/source-analysis"
import { useList } from "@/lib/use-list"
import { wordsFor } from "@/lib/words"
import { describeGithubFailure } from "./github-failure"
import type { GithubRepository } from "./github-source"
import { nameOf, relationOf } from "./repository-words"
import { useGithubSource } from "./use-github-source"

const REQUEST = new Map([
  ["queued", "The request waits."],
  ["pending", "The request runs."],
  ["completed", "The newest request is completed."],
])

function requestText({ analysis }: GithubRepository): string {
  if (analysis === null) return "No analysis was requested."
  const { status, failure_code } = analysis
  if (status === "failed")
    return `The newest request failed: ${failure_code ?? "no reason was given"}.`
  return wordsFor(REQUEST, status)
}

/** The server refuses an id that is not one with `400`, an unknown one with `404`. */
function isMissing(failure: unknown): boolean {
  const { kind } = (failure ?? {}) as Partial<ApiError>
  return kind === "not-found" || kind === "invalid"
}

const countOf = (count: number | null) =>
  count === null ? "Not known" : count.toLocaleString()

function Details({ repository }: { readonly repository: GithubRepository }) {
  const { lists } = repository
  return (
    <section
      aria-labelledby="repository-facts"
      className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-subtle"
    >
      <h2 className="text-subheading font-semibold" id="repository-facts">
        In your catalog
      </h2>
      <Facts>
        <Fact name="Relation">{relationOf(repository)}</Fact>
        <Fact name="Star lists">
          {lists.length === 0
            ? "None"
            : lists.map(({ name }) => name).join(", ")}
        </Fact>
        <Fact name="Added">
          <When none="Not known" value={repository.added_at} />
        </Fact>
        <Fact name="Starred at">
          <When none="Not known" value={repository.starred_at} />
        </Fact>
      </Facts>
      <h2 className="text-subheading font-semibold">At GitHub</h2>
      <Facts>
        <Fact name="Language">{repository.language ?? "Not known"}</Fact>
        <Fact name="Last push">
          <When none="Not known" value={repository.pushed_at} />
        </Fact>
        <Fact name="Stars">{countOf(repository.stars)}</Fact>
        <Fact name="Forks">{countOf(repository.forks)}</Fact>
        <Fact name="Read from GitHub">
          <When
            none="GitHub has given no details yet"
            value={repository.fetched_at}
          />
        </Fact>
      </Facts>
    </section>
  )
}

function Content({ repository }: { readonly repository: GithubRepository }) {
  return (
    <>
      {repository.description === null ? null : (
        <p className="text-body break-words">{repository.description}</p>
      )}
      <Details repository={repository} />
      <section
        aria-labelledby="repository-analysis"
        className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-subtle"
      >
        <h2 className="text-subheading font-semibold" id="repository-analysis">
          Analysis
        </h2>
        <p className="text-body break-words">{requestText(repository)}</p>
        <SourceAnalysis family="repository" sourceId={repository.source_id} />
      </section>
    </>
  )
}

/** One repository of the catalog. */
export function RepositoryPage({
  repositoryId,
}: {
  readonly repositoryId: string
}) {
  const source = useGithubSource()
  const { value, failure, hasFailed, pending, refresh } = useList(
    useCallback(
      (signal: AbortSignal) => source.repository(repositoryId, signal),
      [source, repositoryId]
    )
  )
  const missing = isMissing(failure)
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
      <Link
        className="inline-flex min-h-7 items-center self-start text-body underline underline-offset-4"
        to="/github"
      >
        All repositories
      </Link>
      {/* One heading for all states: it has the focus since the navigation. */}
      <h1 className="text-heading-sm font-semibold break-words">
        {missing
          ? "No such repository"
          : value === null
            ? "Repository"
            : nameOf(value)}
      </h1>
      {pending ? <p role="status">Loading the repository</p> : null}
      {missing ? (
        <p className="text-body">
          Your catalog has no repository at this address. You may have removed
          its star, or it belongs to another user.
        </p>
      ) : null}
      {hasFailed && !missing ? (
        <Problem onRetry={refresh}>
          {describeGithubFailure(failure, "The repository could not load.")}
        </Problem>
      ) : null}
      {value === null ? null : <Content repository={value} />}
    </section>
  )
}
