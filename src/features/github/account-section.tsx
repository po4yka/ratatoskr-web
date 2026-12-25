import type { ApiError } from "@/api/gateway/errors"
import { Fact, Facts } from "@/components/facts"
import { Problem } from "@/components/problem"
import { useList } from "@/lib/use-list"
import { wordsFor } from "@/lib/words"
import { describeGithubFailure } from "./github-failure"
import type { GithubAccount } from "./github-source"
import { SyncItem } from "./sync-item"
import { useGithubSource } from "./use-github-source"

const STATUS = new Map([
  ["connected", "Connected"],
  ["reauthorization_required", "Needs a new token"],
])

const isMissing = (failure: unknown) =>
  (failure as Partial<ApiError> | null)?.kind === "not-found"

function Permissions({
  lead,
  names,
}: {
  readonly lead: string
  readonly names: readonly string[]
}) {
  return names.length === 0 ? null : (
    <p className="text-body break-words">{`${lead} ${names.join(", ")}.`}</p>
  )
}

function Account({
  account: {
    login,
    status,
    missing_permissions,
    unverified_permissions,
    syncs,
  },
}: {
  readonly account: GithubAccount
}) {
  return (
    <>
      <Facts>
        <Fact name="Login">{login ?? "GitHub did not name it"}</Fact>
        <Fact name="State">{wordsFor(STATUS, status)}</Fact>
      </Facts>
      {status === "reauthorization_required" ? (
        <p className="rounded-lg border border-destructive/30 p-3 text-body text-destructive">
          GitHub refused the token, so nothing is synchronized. The operator of
          your server replaces it with the command <code>reconnect-pat</code>.
        </p>
      ) : null}
      <Permissions
        lead="The token lacks these permissions:"
        names={missing_permissions}
      />
      <Permissions
        lead="These permissions of the token could not be checked:"
        names={unverified_permissions}
      />
      <ul
        aria-label="Synchronizations"
        className="grid gap-4 border-t border-border pt-4 md:grid-cols-3"
      >
        <SyncItem name="All stars" sync={syncs.full} />
        <SyncItem name="New stars" sync={syncs.incremental} />
        <SyncItem name="Star lists" sync={syncs.star_lists} />
      </ul>
    </>
  )
}

/** The connected account and how its synchronizations ended. */
export function AccountSection({
  title = "Account",
}: {
  readonly title?: string
}) {
  const source = useGithubSource()
  const { value, failure, hasFailed, pending, refresh } = useList(
    source.account
  )
  return (
    <section
      aria-labelledby="github-account"
      className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-subtle"
    >
      <h2 className="text-subheading font-semibold" id="github-account">
        {title}
      </h2>
      {pending ? <p role="status">Loading the account</p> : null}
      {value === null ? null : <Account account={value} />}
      {isMissing(failure) ? (
        <p className="text-body">
          No GitHub account is connected. The operator of your server connects
          one with the command <code>connect-pat</code>.
        </p>
      ) : null}
      {hasFailed && !isMissing(failure) ? (
        <Problem onRetry={refresh}>
          {describeGithubFailure(failure, "The account could not load.")}
        </Problem>
      ) : null}
    </section>
  )
}
