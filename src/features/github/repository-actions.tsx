import { useRef, type RefObject } from "react"
import { Card } from "@/components/card"
import { RemovalDialog } from "@/components/removal-dialog"
import { Button } from "@/components/ui/button"
import { leadOf, stepsOf } from "./action-result-words"
import { ACTIONS, type ActionMode } from "./action-words"
import type { GithubRepository } from "./github-source"
import { useRepositoryAction } from "./use-repository-action"

function modesFor(repository: GithubRepository): ActionMode[] {
  const { full_name, starred, tracked } = repository
  // Each request names the repository.
  if (full_name === null) return []
  return [starred ? "unstar" : "star", tracked ? "untrack" : "track"]
}

function Result({
  result: { mode, answer },
}: {
  readonly result: NonNullable<Action["result"]>
}) {
  return (
    <>
      <p className="text-body">{leadOf(answer)}</p>
      <ul className="flex flex-col gap-1 text-body">
        {stepsOf(mode, answer).map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ul>
    </>
  )
}

type Action = ReturnType<typeof useRepositoryAction>

function Buttons({
  modes,
  action: { ask, checking },
}: {
  readonly modes: readonly ActionMode[]
  readonly action: Action
}) {
  return modes.length === 0 ? null : (
    <div className="flex flex-wrap gap-3">
      {modes.map((mode) => (
        <Button
          className="aria-disabled:opacity-50"
          disabled={checking !== null}
          focusableWhenDisabled
          key={mode}
          onClick={() => void ask(mode)}
          variant="outline"
        >
          {ACTIONS[mode].ask}
        </Button>
      ))}
    </div>
  )
}

function Outcome({
  action: { checking, problem, result },
  outcomeRef,
}: {
  readonly action: Action
  readonly outcomeRef: RefObject<HTMLDivElement | null>
}) {
  return (
    <>
      {problem === null ? null : (
        <p className="text-body text-destructive" role="alert">
          {problem}
        </p>
      )}
      <div
        className="flex flex-col gap-2 outline-none empty:hidden"
        ref={outcomeRef}
        role="status"
        tabIndex={-1}
      >
        {checking === null ? null : <p>Asking the server</p>}
        {result === null ? null : <Result result={result} />}
      </div>
    </>
  )
}

function Question({
  action: { question },
  repository,
  outcomeRef,
}: {
  readonly repository: GithubRepository
  readonly action: Action
  readonly outcomeRef: RefObject<HTMLDivElement | null>
}) {
  const words = ACTIONS[question.item?.mode ?? "star"]
  const name = question.item?.body.target.repository_full_name ?? ""
  return (
    <RemovalDialog
      labels={{
        keep: words.keep,
        remove: words.confirm,
        pending: "Asking the server…",
      }}
      outcomeRef={outcomeRef}
      removal={question}
      title={words.title(name)}
      variant={words.isUndo ? "destructive" : "default"}
    >
      {words.consequence(repository)}
    </RemovalDialog>
  )
}

/** What the user can do with one repository. Each action asks first. */
export function RepositoryActions({
  repository,
  isGone,
  onDone,
}: {
  readonly repository: GithubRepository
  /** It left the catalog, so only the outcome of the last action stays. */
  readonly isGone: boolean
  readonly onDone: () => void
}) {
  const outcome = useRef<HTMLDivElement>(null)
  const action = useRepositoryAction(repository, onDone)
  const modes = isGone ? [] : modesFor(repository)
  if (modes.length === 0 && action.result === null) return null
  return (
    <Card title="Star and track">
      <Buttons action={action} modes={modes} />
      <Outcome action={action} outcomeRef={outcome} />
      <Question action={action} outcomeRef={outcome} repository={repository} />
    </Card>
  )
}
