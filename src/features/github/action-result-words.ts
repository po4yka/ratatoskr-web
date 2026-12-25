import { spaced } from "@/lib/words"
import { ACTIONS, type ActionMode } from "./action-words"
import type { RepositoryActionResult } from "./github-source"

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
const UNDONE = {
  provider_star: {
    done: "The star at GitHub is gone.",
    before: "GitHub had no star of yours.",
  },
  desired_backup: {
    done: "Vault is no longer asked to back it up for you. What it has stays.",
    before: "Vault was not asked to back it up for you.",
  },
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
      ACTIONS[mode].isUndo &&
        (words.step === "provider_star" || words.step === "desired_backup")
        ? { ...words, ...UNDONE[words.step] }
        : words,
      result[words.step]
    )
  ).filter((text) => text !== null)
