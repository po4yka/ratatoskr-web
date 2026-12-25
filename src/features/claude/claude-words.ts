import { describeServiceFailure } from "@/lib/service-failure"
import { wordsFor } from "@/lib/words"

export const ARCHIVE = "/archives/claude"

/** One sentence for a failed read of the Claude Archive. */
export const describeClaudeFailure = (failure: unknown, fallback: string) =>
  describeServiceFailure(failure, { service: "Claude Archive", fallback })

const UPSTREAM = new Map([
  ["present", "There in the latest export"],
  ["missing_from_latest_snapshot", "Not in the latest export"],
  ["explicitly_deleted", "Deleted at Claude"],
  ["access_lost", "No access at Claude any more"],
  ["unknown", "Not known"],
])

/** What the archive knows about the record at Claude. */
export const upstreamText = (state: string) => wordsFor(UPSTREAM, state)

export const conversationTitle = ({
  title,
}: {
  readonly title: string | null
}) => title ?? "Untitled conversation"
export const projectTitle = ({ title }: { readonly title: string | null }) =>
  title ?? "Untitled project"
export const artifactTitle = ({ title }: { readonly title: string | null }) =>
  title ?? "Untitled Artifact"
