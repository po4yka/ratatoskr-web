import { When } from "@/features/sessions/site-session-group"
import { wordsFor } from "@/lib/words"
import type { GithubSync } from "./github-source"

const STATUS = new Map([
  ["completed", "Completed"],
  ["failed", "Failed"],
  ["cancelled", "Cancelled"],
])
const REASONS = new Map([
  ["token_refused", "GitHub refused the token"],
  ["access_refused", "GitHub refused the access, or a permission is missing"],
  ["provider_unavailable", "the request to GitHub failed"],
  ["ordering_gap", "the stars did not come in the expected order"],
  ["list_too_large", "a star list is too large"],
])
const LEFT_OUT = new Map([
  ["stars", "stars"],
  ["removed_stars", "removed stars"],
  ["star_lists", "star lists"],
  ["empty_star_lists", "star lists without repositories"],
])

function reasonOf({ failure_code, failed_list_name }: GithubSync) {
  if (failure_code === null) return null
  return failure_code === "list_too_large" && failed_list_name !== null
    ? `the star list “${failed_list_name}” is too large`
    : wordsFor(REASONS, failure_code)
}

function LastRun({ sync }: { readonly sync: GithubSync }) {
  const reason = reasonOf(sync)
  const leftOut = sync.left_out.map((part) => wordsFor(LEFT_OUT, part))
  return (
    <>
      <p className="text-body">
        {wordsFor(STATUS, sync.status)}{" "}
        <When none="at an unknown time" value={sync.ended_at} />.
      </p>
      {reason === null ? null : (
        <p className="text-body break-words">{`Reason: ${reason}.`}</p>
      )}
      {leftOut.length === 0 ? null : (
        <p className="text-body">
          {`Not brought up to date: ${leftOut.join(", ")}.`}
        </p>
      )}
      {sync.status === "completed" ? null : (
        <p className="text-body text-muted-foreground">
          {sync.last_completed_at === null ? (
            "No run has completed yet."
          ) : (
            <>
              Last completed{" "}
              <When none="at an unknown time" value={sync.last_completed_at} />.
            </>
          )}
        </p>
      )}
    </>
  )
}

/** How the last run of one synchronization ended. */
export function SyncItem({
  name,
  sync,
}: {
  readonly name: string
  readonly sync: GithubSync | null
}) {
  return (
    <li className="flex min-w-0 flex-col gap-1">
      <h3 className="text-body font-medium">{name}</h3>
      {sync === null ? (
        <p className="text-body text-muted-foreground">No run has ended yet.</p>
      ) : (
        <LastRun sync={sync} />
      )}
    </li>
  )
}
