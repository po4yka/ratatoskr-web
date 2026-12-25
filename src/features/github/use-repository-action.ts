import { useState } from "react"
import { useRemoval } from "@/lib/use-removal"
import {
  ACTIONS,
  describeActionFailure,
  describePreparation,
  NOT_CONNECTED,
  REPLACED,
  type ActionMode,
} from "./action-words"
import type {
  GithubRepository,
  RepositoryAction,
  RepositoryActionResult,
  RepositoryPreview,
} from "./github-source"
import { useGithubSource } from "./use-github-source"

/**
 * One confirmed attempt. The same request sent again gives the stored result,
 * so a repeat after a lost answer sends exactly this one.
 */
const newAttempt = (
  mode: ActionMode,
  { target, account_ref }: RepositoryPreview
): RepositoryAction => ({
  mode,
  target,
  ...(mode === "star" ? { account_ref } : {}),
  idempotency_key: crypto.randomUUID(),
  confirmation_evidence_ref: `web-confirmation:${crypto.randomUUID()}`,
})

/** The preview offers no undo, so the target comes from the catalog. */
const undoAttempt = (
  mode: "unstar" | "untrack",
  {
    repository: { full_name, github_repository_numeric_id },
    account_ref,
  }: {
    readonly repository: GithubRepository
    readonly account_ref: RepositoryAction["account_ref"]
  }
): RepositoryAction => ({
  mode,
  target: {
    canonical_url: `https://github.com/${full_name}`,
    github_repository_numeric_id,
    repository_full_name: full_name ?? "",
  },
  idempotency_key: crypto.randomUUID(),
  // The end of tracking changes nothing at GitHub and refuses both.
  ...(mode === "unstar"
    ? {
        account_ref,
        confirmation_evidence_ref: `web-confirmation:${crypto.randomUUID()}`,
      }
    : {}),
})

function refusalOf(
  mode: ActionMode,
  {
    preview,
    repository,
  }: {
    readonly preview: RepositoryPreview
    readonly repository: GithubRepository
  }
): string | null {
  const { github_repository_numeric_id: number } = preview.target
  if (number !== repository.github_repository_numeric_id) return REPLACED
  return preview.available_actions.includes(mode)
    ? null
    : (ACTIONS[mode].notOffered ?? "")
}

/** The preview, the question and the action on one repository. */
export function useRepositoryAction(
  repository: GithubRepository,
  onDone: () => void
) {
  const source = useGithubSource()
  const [checking, setChecking] = useState<ActionMode | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [result, setResult] = useState<{
    readonly mode: ActionMode
    readonly answer: RepositoryActionResult
  } | null>(null)
  const question = useRemoval<{ body: RepositoryAction; mode: ActionMode }>({
    async remove({ body, mode }) {
      setResult({ mode, answer: await source.act(body) })
      return ""
    },
    onGone: onDone,
    describe: describeActionFailure,
  })

  /** The request to confirm, or the sentence that says why there is none. */
  async function prepare(mode: ActionMode): Promise<RepositoryAction | string> {
    if (mode === "untrack")
      return undoAttempt(mode, { repository, account_ref: null })
    if (mode === "unstar") {
      const { account_ref } = await source.account()
      return account_ref === null
        ? NOT_CONNECTED
        : undoAttempt(mode, { repository, account_ref })
    }
    const preview = await source.preview({
      repository_url: `https://github.com/${repository.full_name}`,
    })
    return refusalOf(mode, { preview, repository }) ?? newAttempt(mode, preview)
  }

  async function ask(mode: ActionMode) {
    if (checking !== null) return
    setChecking(mode)
    setProblem(null)
    setResult(null)
    try {
      const body = await prepare(mode)
      if (typeof body === "string") setProblem(body)
      else question.ask({ mode, body })
    } catch (failure) {
      setProblem(describePreparation(mode, failure))
    } finally {
      setChecking(null)
    }
  }

  return { ask, checking, problem, result, question }
}
