import type { HttpApiError } from "@/api/gateway/errors"
import { describeWriteFailure, isNotFound } from "@/lib/request-failure"
import { spaced } from "@/lib/words"
import { describeGithubFailure } from "./github-failure"
import type { GithubRepository, RepositoryActionResult } from "./github-source"

export type ActionMode = "star" | "track" | "untrack"

interface Words {
  /** The button that asks. The dots say that a question follows. */
  readonly ask: string
  readonly title: (name: string) => string
  readonly consequence: (repository: GithubRepository) => string
  readonly confirm: string
  readonly keep: string
  /** For an action that the preview has to offer. */
  readonly notOffered?: string
  /** Takes something away. */
  readonly isUndo?: true
}

/** What keeps the repository in the backup after the end of tracking. */
function whatStays({ starred, lists }: GithubRepository): string {
  const names = lists.map(({ name }) => name).join(", ")
  const ties = [
    ...(starred ? ["your star"] : []),
    ...(lists.length === 0
      ? []
      : [`your star ${lists.length === 1 ? "list" : "lists"} ${names}`]),
  ]
  if (ties.length === 0)
    return "Ratatoskr no longer asks Vault to back it up for you."
  const isOne = ties.length === 1 && lists.length < 2
  const text = ties.join(" and ")
  return `${text[0].toUpperCase()}${text.slice(1)} ${isOne ? "stays" : "stay"}, so Vault is still asked to back it up.`
}

export const ACTIONS: Readonly<Record<ActionMode, Words>> = {
  star: {
    ask: "Star at GitHub…",
    title: (name) => `Star ${name} at GitHub?`,
    consequence: () =>
      "Your connected account stars the repository, and others can see that at GitHub. Vault is asked to back it up.",
    confirm: "Set the star",
    keep: "Set no star",
    notOffered:
      "The connected account cannot star a repository. It is missing, or its token lacks the permission.",
  },
  track: {
    ask: "Track…",
    title: (name) => `Track ${name}?`,
    consequence: () =>
      "Ratatoskr watches the repository for you, and Vault is asked to back it up. Nothing changes at GitHub.",
    confirm: "Track it",
    keep: "Do not track it",
    notOffered: "The server does not offer to track this repository.",
  },
  untrack: {
    ask: "Stop tracking…",
    title: (name) => `Stop tracking ${name}?`,
    consequence: (repository) =>
      `Ratatoskr no longer watches the repository for you, and nothing changes at GitHub. ${whatStays(repository)} Vault deletes nothing that it has.`,
    confirm: "Stop tracking it",
    keep: "Keep tracking it",
    isUndo: true,
  },
}

export const RENAMED =
  "GitHub shows no such repository to you, or it has another name now."
export const REPLACED =
  "Another repository has this name at GitHub now, so nothing was sent."

export const describePreviewFailure = (failure: unknown) =>
  isNotFound(failure)
    ? RENAMED
    : describeGithubFailure(failure, "The repository could not be checked.")

const codeOf = (failure: unknown) =>
  (failure as Partial<HttpApiError> | null)?.code

export function describeActionFailure(failure: unknown): string {
  return codeOf(failure) === "github.action.in_progress"
    ? "GitHub Catalog still works on this. Try again in a moment to see the result."
    : describeWriteFailure(failure, {
        refused: "The server did not take the request.",
        unknown: "it was done",
      })
}

const LEADS = new Map([
  ["succeeded", "It is done."],
  ["partial", "Only a part was done."],
  ["failed", "No step succeeded."],
])
export const leadOf = ({ aggregate }: RepositoryActionResult) =>
  LEADS.get(aggregate) ?? spaced(aggregate)

const REASONS = new Map([
  ["not_authorized", "the account is not yours to use"],
  ["account_required", "no connected account can do it"],
  ["account_selection_required", "more than one account is connected"],
  ["scope_missing", "the token of the account lacks the permission"],
  ["target_changed", "the repository has another name or number now"],
  ["dependency_unavailable", "a part of the server did not answer"],
  ["provider_unavailable", "GitHub did not complete the request"],
  ["outcome_unknown", "GitHub gave no final answer, so it may have happened"],
  ["catalog_persistence_failed", "the catalog could not save it"],
  ["policy_publication_failed", "Vault could not be asked"],
  [
    "still_held",
    "Vault is still asked to back it up, because you star it, track it or have it in a star list",
  ],
  [
    "prerequisite_failed",
    "not tried, because a step before it did not succeed",
  ],
])

/** The words that an undo has in place of those below. */
const UNDONE_BACKUP = {
  done: "Vault is no longer asked to back it up for you. What it has stays.",
  before: "Vault was not asked to back it up for you.",
}

const STEPS = [
  {
    step: "watch",
    name: "Tracking",
    done: "You do not track it any more.",
    before: "You did not track it any more.",
  },
  {
    step: "metadata",
    name: "Facts about the repository",
    done: "The facts about the repository are saved.",
    before: "The facts about the repository are saved.",
  },
  {
    step: "provider_star",
    name: "Star",
    done: "GitHub has the star.",
    before: "GitHub had the star already.",
  },
  {
    step: "desired_backup",
    name: "Backup",
    done: "A backup is asked for. It does not exist yet.",
    before: "A backup was asked for before.",
  },
] as const

function stepText(
  words: { name: string; done: string; before: string },
  outcome: RepositoryActionResult[(typeof STEPS)[number]["step"]]
): string | null {
  // Only the end of tracking has an outcome for the watch.
  if (outcome == null) return null
  if (outcome.status === "already_applied") return words.before
  if (!("reason" in outcome)) return words.done
  const { reason } = outcome
  return reason === "not_applicable"
    ? null
    : `${words.name}: ${REASONS.get(reason) ?? spaced(reason)}.`
}

/** What became of each step that belongs to the action. */
export const stepsOf = (
  mode: ActionMode,
  result: RepositoryActionResult
): string[] =>
  STEPS.map((words) =>
    stepText(
      words.step === "desired_backup" && ACTIONS[mode].isUndo
        ? { ...words, ...UNDONE_BACKUP }
        : words,
      result[words.step]
    )
  ).filter((text) => text !== null)
