import { useState } from "react"
import { useRemoval } from "@/lib/use-removal"
import {
  ACTIONS,
  describeActionFailure,
  describePreviewFailure,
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

/** The end of tracking works also when GitHub does not have the repository. */
const endOfTracking = ({
  full_name,
  github_repository_numeric_id,
}: GithubRepository): RepositoryAction => ({
  mode: "untrack",
  target: {
    canonical_url: `https://github.com/${full_name}`,
    github_repository_numeric_id,
    repository_full_name: full_name ?? "",
  },
  idempotency_key: crypto.randomUUID(),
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

  async function ask(mode: ActionMode) {
    if (checking !== null) return
    setProblem(null)
    setResult(null)
    if (mode === "untrack")
      return question.ask({ mode, body: endOfTracking(repository) })
    setChecking(mode)
    try {
      const preview = await source.preview({
        repository_url: `https://github.com/${repository.full_name}`,
      })
      const refusal = refusalOf(mode, { preview, repository })
      if (refusal === null)
        question.ask({ mode, body: newAttempt(mode, preview) })
      else setProblem(refusal)
    } catch (failure) {
      setProblem(describePreviewFailure(failure))
    } finally {
      setChecking(null)
    }
  }

  return { ask, checking, problem, result, question }
}
