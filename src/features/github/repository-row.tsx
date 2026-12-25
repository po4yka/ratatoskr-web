import { Link } from "react-router"
import type { GithubRepository } from "./github-source"
import { nameOf, relationOf } from "./repository-words"

function detailsOf({ fetched_at, language, stars }: GithubRepository) {
  if (fetched_at === null) return ["No details from GitHub yet"]
  return [
    language,
    stars === null
      ? null
      : `${stars.toLocaleString()} ${stars === 1 ? "star" : "stars"}`,
  ].filter((detail) => detail !== null)
}

function listsOf({ lists }: GithubRepository) {
  if (lists.length === 0) return null
  const names = lists.map(({ name }) => name).join(", ")
  return `In the ${lists.length === 1 ? "list" : "lists"} ${names}`
}

export function RepositoryRow({
  repository,
}: {
  readonly repository: GithubRepository
}) {
  const lists = listsOf(repository)
  return (
    <li className="flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-card p-5 shadow-subtle">
      <Link
        className="inline-flex min-h-7 items-center self-start text-subheading font-semibold break-all underline-offset-4 hover:underline"
        to={`/github/${encodeURIComponent(repository.id)}`}
      >
        {nameOf(repository)}
      </Link>
      {repository.description === null ? null : (
        <p className="text-body break-words">{repository.description}</p>
      )}
      <p className="text-caption text-muted-foreground">
        {[relationOf(repository), ...detailsOf(repository)].join(" · ")}
      </p>
      {lists === null ? null : (
        <p className="text-caption break-words text-muted-foreground">
          {lists}
        </p>
      )}
    </li>
  )
}
