import type { HttpApiError } from "@/api/gateway/errors"
import { describeWriteFailure, isNotFound } from "@/lib/request-failure"
import { describeGithubFailure } from "./github-failure"
import type { GithubRepository } from "./github-source"

export type ActionMode = "star" | "track" | "unstar" | "untrack"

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

/** What of the user stays after an undo, and what that means for the backup. */
function whatStays(ties: readonly string[]): string {
  return ties.length === 0
    ? "The repository leaves your catalog, and Ratatoskr no longer asks Vault to back it up for you."
    : `You still ${ties.join(" and ")}, so Vault is still asked to back it up.`
}

const inLists = ({ lists }: GithubRepository) =>
  lists.length === 0
    ? []
    : [
        `have it in the star ${lists.length === 1 ? "list" : "lists"} ${lists.map(({ name }) => name).join(", ")}`,
      ]

const KEPT = "Vault deletes nothing that it has."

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
  unstar: {
    ask: "Remove the star…",
    title: (name) => `Remove your star from ${name} at GitHub?`,
    consequence: (repository) =>
      `This changes your GitHub account. ${whatStays([
        ...(repository.tracked ? ["track it"] : []),
        ...inLists(repository),
      ])} ${KEPT}`,
    confirm: "Remove the star",
    keep: "Keep the star",
    isUndo: true,
  },
  untrack: {
    ask: "Stop tracking…",
    title: (name) => `Stop tracking ${name}?`,
    consequence: (repository) =>
      `Only Ratatoskr changes: it no longer watches the repository for you. ${whatStays(
        [...(repository.starred ? ["star it"] : []), ...inLists(repository)]
      )} ${KEPT}`,
    confirm: "Stop tracking it",
    keep: "Keep tracking it",
    isUndo: true,
  },
}

const RENAMED =
  "GitHub shows no such repository to you, or it has another name now."
export const REPLACED =
  "Another repository has this name at GitHub now, so nothing was sent."

export const NOT_CONNECTED =
  "A GitHub account is not connected, so the star cannot be removed."

/** Why there is no question: the preview or the account could not be read. */
export function describePreparation(
  mode: ActionMode,
  failure: unknown
): string {
  if (isNotFound(failure)) return mode === "unstar" ? NOT_CONNECTED : RENAMED
  return describeGithubFailure(
    failure,
    mode === "unstar"
      ? "The GitHub account could not be read."
      : "The repository could not be checked."
  )
}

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
