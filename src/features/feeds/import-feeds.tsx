import { useId, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { Card } from "@/components/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { feedsSource } from "./feeds-source"
import {
  describeImportFailure,
  importText,
  TOO_LARGE,
  UNREADABLE,
} from "./import-words"

type Source = ReturnType<typeof feedsSource>

const MAX_BYTES = 1024 * 1024

const bytesOf = (file: File) =>
  file.arrayBuffer().then(
    (buffer) => new Uint8Array(buffer),
    () => null
  )

function useImport(source: Source, onImported: () => void) {
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [outcome, setOutcome] = useState("")

  function check(file: File | null) {
    setOutcome("")
    setProblem(file !== null && file.size > MAX_BYTES ? TOO_LARGE : null)
  }

  /** Answers whether the server took the file. */
  async function send(file: File): Promise<boolean> {
    if (pending) return false
    check(file)
    if (file.size > MAX_BYTES) return false
    setPending(true)
    try {
      const bytes = await bytesOf(file)
      if (bytes === null) {
        setProblem(UNREADABLE)
        return false
      }
      const counts = await source.importFile(bytes)
      flushSync(() => setOutcome(importText(counts)))
      onImported()
      return true
    } catch (failure) {
      setProblem(describeImportFailure(failure))
      return false
    } finally {
      setPending(false)
    }
  }
  return { pending, problem, outcome, check, send }
}

function FileForm({
  problem,
  pending,
  onChoose,
  onSend,
}: {
  readonly problem: string | null
  readonly pending: boolean
  readonly onChoose: (file: File | null) => void
  readonly onSend: (form: HTMLFormElement) => void
}) {
  const id = useId()
  return (
    <form
      className="flex flex-col items-start gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        onSend(event.currentTarget)
      }}
    >
      <div className="flex w-full min-w-0 flex-col gap-1.5">
        <label className="text-caption font-medium" htmlFor={id}>
          OPML file
        </label>
        <Input
          accept=".opml,.xml"
          aria-describedby={
            problem === null ? `${id}-help` : `${id}-help ${id}-problem`
          }
          aria-invalid={problem !== null}
          disabled={pending}
          id={id}
          onChange={(event) => onChoose(event.target.files?.[0] ?? null)}
          required={true}
          type="file"
        />
        <p className="text-caption text-muted-foreground" id={`${id}-help`}>
          The list of feeds that another reader exports, at most 1 MiB.
        </p>
        {problem === null ? null : (
          <p
            className="text-body text-destructive"
            id={`${id}-problem`}
            role="alert"
          >
            {problem}
          </p>
        )}
      </div>
      <Button
        disabled={pending}
        focusableWhenDisabled
        type="submit"
        variant="outline"
      >
        Import the feeds
      </Button>
      {pending ? <p role="status">Sending the file</p> : null}
    </form>
  )
}

/** Takes the subscriptions of another reader. The server reads the file. */
export function ImportFeeds({
  source,
  isSaving,
  onImported,
}: {
  readonly source: Source
  /** Whether this installation saves entries without a click. */
  readonly isSaving: boolean
  readonly onImported: () => void
}) {
  const { pending, problem, outcome, check, send } = useImport(
    source,
    onImported
  )
  const [file, setFile] = useState<File | null>(null)
  const result = useRef<HTMLParagraphElement>(null)

  async function submit(form: HTMLFormElement) {
    if (file === null || !(await send(file))) return
    form.reset()
    setFile(null)
    result.current?.focus()
  }

  return (
    <Card title="Import from another reader">
      <p className="text-caption text-muted-foreground">
        The folders and names of the file are not kept. The entries that are
        there already are not saved.
        {isSaving
          ? " New entries are saved within the bounds of a day, and each can cost an analysis."
          : null}
      </p>
      <FileForm
        onChoose={(chosen) => {
          setFile(chosen)
          check(chosen)
        }}
        onSend={(form) => void submit(form)}
        pending={pending}
        problem={problem}
      />
      <p
        className="text-body outline-none empty:hidden"
        ref={result}
        role="status"
        tabIndex={-1}
      >
        {outcome}
      </p>
    </Card>
  )
}
