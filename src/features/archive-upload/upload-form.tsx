import { useRef } from "react"
import { flushSync } from "react-dom"
import { Link } from "react-router"
import { UploadProgress } from "@/components/upload-progress"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { waitText } from "@/lib/wait-text"
import { importPath, type UploadTarget } from "./upload-target"
import type { UploadProblem } from "./upload-words"
import { useArchiveUpload } from "./use-archive-upload"

type Upload = ReturnType<typeof useArchiveUpload>

function Failure({
  problem: { text, operation, hasEnded },
  target,
  onAgain,
}: {
  readonly problem: UploadProblem
  readonly target: UploadTarget
  readonly onAgain: () => void
}) {
  return (
    <div className="mt-2 flex flex-col items-start gap-3">
      <p className="text-body text-destructive" id="export-error" role="alert">
        {text}
      </p>
      {operation === null ? null : (
        <Link
          className="text-body underline underline-offset-4"
          to={importPath(operation, target)}
        >
          Open the old import
        </Link>
      )}
      {hasEnded ? (
        <Button onClick={onAgain} type="button" variant="outline">
          Import it again
        </Button>
      ) : null}
    </div>
  )
}

const PENDING = { read: "Reading the file…", send: "Sending the file…" }

/** A shorter wait would only flicker. */
const SHOWN_SECONDS = 5

function WaitNote({ seconds }: { readonly seconds: number | null }) {
  return seconds === null || seconds < SHOWN_SECONDS ? null : (
    <p className="mt-2 text-caption text-muted-foreground">
      {`The server takes only some requests in a minute. The upload goes on by itself in ${waitText(seconds)}.`}
    </p>
  )
}

function Buttons({
  upload: { read, sent, size, wait, stop },
  onStopped,
}: {
  readonly upload: Upload
  readonly onStopped: () => void
}) {
  const pending = sent !== null
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      <Button disabled={pending} type="submit">
        {pending
          ? PENDING[read === null ? "send" : "read"]
          : "Import the export"}
      </Button>
      {/* After the last chunk the import can have started, but not in a wait. */}
      {pending && (sent < size || wait !== null) ? (
        <Button
          onClick={() => {
            // The button goes, so the focus moves to what happened.
            flushSync(stop)
            onStopped()
          }}
          type="button"
          variant="outline"
        >
          Stop sending
        </Button>
      ) : null}
    </div>
  )
}

/** Sends one ZIP file to a service that takes archives. */
export function UploadForm({ target }: { readonly target: UploadTarget }) {
  const upload = useArchiveUpload(target)
  const { size, problem, read, sent, stopped, choose, submit, submitAnew } =
    upload
  const { texts } = target
  const outcome = useRef<HTMLParagraphElement>(null)
  const pending = sent !== null

  return (
    <form
      aria-labelledby="export-import"
      className="rounded-xl border border-border bg-card p-5 shadow-subtle"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <h2 className="text-heading-sm font-semibold" id="export-import">
        {texts.heading}
      </h2>
      <div className="mt-2 flex flex-col gap-2 text-body" id="export-what">
        {texts.what.map((text) => (
          <p key={text}>{text}</p>
        ))}
      </div>
      <label className="mt-3 block text-body font-medium" htmlFor="export">
        ZIP file of the export
      </label>
      <Input
        accept="application/zip,.zip"
        aria-describedby={
          problem === null
            ? "export-what export-help"
            : "export-what export-help export-error"
        }
        aria-invalid={problem !== null}
        className="mt-2"
        disabled={pending}
        id="export"
        onChange={(event) => choose(event.target.files?.[0] ?? null)}
        required={true}
        type="file"
      />
      <p className="mt-2 text-caption text-muted-foreground" id="export-help">
        {texts.help}
      </p>
      {problem === null ? null : (
        <Failure
          onAgain={() => void submitAnew()}
          problem={problem}
          target={target}
        />
      )}
      {pending ? <UploadProgress read={read} sent={sent} size={size} /> : null}
      <WaitNote seconds={upload.wait} />
      <p
        className="mt-2 text-body outline-none empty:hidden"
        ref={outcome}
        role="status"
        tabIndex={-1}
      >
        {stopped
          ? "You stopped it before the import started. What arrived stays for a day, so the same file goes on from there."
          : null}
      </p>
      <Buttons onStopped={() => outcome.current?.focus()} upload={upload} />
    </form>
  )
}
