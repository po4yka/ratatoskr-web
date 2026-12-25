import { useCallback } from "react"
import { Card } from "@/components/card"
import { Fact, Facts } from "@/components/facts"
import { RecordPage } from "@/components/record-page"
import { When } from "@/features/sessions/site-session-group"
import { SourceAnalysis } from "@/features/source-analysis/source-analysis"
import { isNotFound } from "@/lib/request-failure"
import { useList } from "@/lib/use-list"
import { wordsFor } from "@/lib/words"
import { describeGithubFailure } from "./github-failure"
import type { GithubRepository } from "./github-source"
import { nameOf, relationOf } from "./repository-words"
import { RepositoryActions } from "./repository-actions"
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

const countOf = (count: number | null) =>
  count === null ? "Not known" : count.toLocaleString()

function Details({ repository }: { readonly repository: GithubRepository }) {
  const { lists } = repository
  return (
    <>
      {repository.description === null ? null : (
        <p className="text-body break-words">{repository.description}</p>
      )}
      <Card title="In your catalog">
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
      </Card>
      <Card title="At GitHub">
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
      </Card>
      <Card title="Analysis">
        <p className="text-body break-words">{requestText(repository)}</p>
        <SourceAnalysis family="repository" sourceId={repository.source_id} />
      </Card>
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
  const record = useList(
    useCallback(
      (signal: AbortSignal) => source.repository(repositoryId, signal),
      [source, repositoryId]
    )
  )
  // A user who gives up the last tie sees what is left: the outcome.
  const isGone = isNotFound(record.failure)
  return (
    <RecordPage
      back={{ to: "/github", label: "All repositories" }}
      describe={describeGithubFailure}
      missing="Your catalog has no repository at this address. You may have removed its star or stopped tracking it, or it belongs to another user."
      noun="repository"
      record={record}
      titleOf={nameOf}
    >
      {(repository) => (
        <>
          <RepositoryActions
            isGone={isGone}
            onDone={record.refresh}
            repository={repository}
          />
          {isGone ? null : <Details repository={repository} />}
        </>
      )}
    </RecordPage>
  )
}
