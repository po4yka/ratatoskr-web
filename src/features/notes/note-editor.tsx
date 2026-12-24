import {
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react"
import { useGateway } from "@/api/gateway/context"
import { useUnsaved } from "@/auth/use-unsaved"
import { RestoredNote } from "@/components/restored-note"
import { Button } from "@/components/ui/button"
import type { LoadedFile } from "./notes-source"
import { describeWriteFailure, mediaTypeOf, notesWrites } from "./notes-write"
import { useIdempotencyKey } from "./use-idempotency-key"
import { WriteProgress } from "./write-progress"

interface Target {
  readonly connectionId: string
  readonly path: string
  readonly loaded: LoadedFile & { readonly text: string }
}

/** The text in the editor, and the revision of the note that it started from. */
interface Draft {
  readonly text: string
  readonly base: string
}

/** Why the content cannot be saved, or `null`: an upload needs one byte at least. */
function validateNote(bytes: Uint8Array): string | null {
  if (bytes.length === 0)
    return "The note is empty. Type some text before you save it."
  return null
}

/**
 * The editor of one text note. A save uploads the new content first, and then
 * sends one `update` whose base is the revision that the editor loaded. The
 * content of a write becomes the base of the next save only when the write
 * succeeds, and Save stays disabled while the write runs, so that a second
 * save never names the old base. A save sent again after a lost answer keeps
 * its Idempotency-Key.
 */
function NoteEditor({
  target: { connectionId, path },
  draft: { text, base },
  restored,
  onChange,
}: {
  readonly target: Target
  readonly draft: Draft
  readonly restored: boolean
  /** Sets the next draft, or `null` to close the editor. */
  readonly onChange: Dispatch<SetStateAction<Draft | null>>
}) {
  const gateway = useGateway()
  const [writes] = useState(() => notesWrites(gateway))
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [sent, setSent] = useState<{
    operationId: string
    hash: string
    running: boolean
  } | null>(null)
  const idempotency = useIdempotencyKey()

  async function save(event: FormEvent) {
    event.preventDefault()
    const bytes = new TextEncoder().encode(text)
    const invalid = validateNote(bytes)
    if (invalid) return setProblem(invalid)
    setPending(true)
    setProblem(null)
    setSent(null)
    try {
      const blob = await writes.upload({
        connectionId,
        bytes,
        mediaType: mediaTypeOf(path),
      })
      const answer = await writes.update({
        connectionId,
        key: idempotency.keyFor(`${path}\n${base}\n${blob.digest.hex}`),
        operation: { update: { path, base_hash: base, blob } },
      })
      idempotency.accepted()
      setSent({
        operationId: answer.operation_id,
        hash: blob.digest.hex,
        running: true,
      })
    } catch (failure) {
      setProblem(describeWriteFailure(failure, "The note could not be saved."))
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => void save(e)}>
      {restored && sent === null ? <RestoredNote /> : null}
      <label className="text-body font-medium" htmlFor="notes-editor-text">
        Note text
      </label>
      <textarea
        className="min-h-64 max-w-[70ch] rounded-lg border border-border bg-background p-3 font-sans text-body-lg"
        id="notes-editor-text"
        onChange={(event) => onChange({ text: event.target.value, base })}
        minLength={1}
        required
        value={text}
      />
      <p className="text-caption text-muted-foreground">
        The vault gets the change only while write-back is on for this vault.
      </p>
      {problem ? (
        <p className="text-body text-destructive" role="alert">
          {problem}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button disabled={pending || sent?.running === true} type="submit">
          {pending ? "Saving the note…" : "Save the note"}
        </Button>
        <Button onClick={() => onChange(null)} type="button" variant="outline">
          Close the editor
        </Button>
      </div>
      {sent ? (
        <WriteProgress
          done="Saved. The vault has the change."
          key={sent.operationId}
          onEnded={() =>
            setSent((current) => current && { ...current, running: false })
          }
          onSucceeded={() =>
            onChange((current) => current && { ...current, base: sent.hash })
          }
          operationId={sent.operationId}
        />
      ) : null}
    </form>
  )
}

/** The text of one note, and the editor when the owner asks for it. */
export function NoteText(target: Target) {
  const { connectionId, path, loaded } = target
  const draft = useUnsaved<Draft | null>({
    key: `note\n${connectionId}\n${path}`,
    initial: () => null,
    // The last save can have reached the vault after the session ended.
    isUnsaved: (kept) => kept?.text !== loaded.text,
  })
  if (draft.value !== null)
    return (
      <NoteEditor
        draft={draft.value}
        onChange={draft.set}
        restored={draft.restored}
        target={target}
      />
    )
  return (
    <>
      <pre className="max-w-[70ch] font-sans text-body-lg whitespace-pre-wrap">
        {loaded.text}
      </pre>
      <Button
        className="self-start"
        onClick={() => draft.set({ text: loaded.text, base: loaded.revision })}
        type="button"
        variant="outline"
      >
        Edit this note
      </Button>
    </>
  )
}
