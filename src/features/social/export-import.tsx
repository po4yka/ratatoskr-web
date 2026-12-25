import { useRef } from "react"
import { flushSync } from "react-dom"
import { Link } from "react-router"
import { useCapabilities } from "@/capabilities/capabilities-context"
import { evaluateGate } from "@/capabilities/gating"
import { UploadProgress } from "@/components/upload-progress"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { WHAT_TO_EXPORT, type ExportProblem } from "./export-words"
import type { ExportProvider } from "./social-source"
import { importPath, useExportUpload } from "./use-export-upload"

type Upload = ReturnType<typeof useExportUpload>

function Failure({
  problem: { text, operation, hasEnded },
  provider,
  onAgain,
}: {
  readonly problem: ExportProblem
  readonly provider: ExportProvider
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
          to={importPath(operation, provider)}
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

function Buttons({
  upload: { read, sent, size, stop },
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
      {/* After the last chunk the import can have started. */}
      {pending && sent < size ? (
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

function ExportForm({ provider }: { readonly provider: ExportProvider }) {
  const upload = useExportUpload(provider)
  const { size, problem, read, sent, stopped, choose, submit, submitAnew } =
    upload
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
        {`Import a data export of ${provider.name}`}
      </h2>
      <p className="mt-2 text-body" id="export-what">
        {`Ask ${provider.name} for a download of your information. ${WHAT_TO_EXPORT}`}
      </p>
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
        One file of at most 512 MiB. Keep this page open while it is sent. If it
        closes, choose the same file again to go on.
      </p>
      {problem === null ? null : (
        <Failure
          onAgain={() => void submitAnew()}
          problem={problem}
          provider={provider}
        />
      )}
      {pending ? <UploadProgress read={read} sent={sent} size={size} /> : null}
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

/** The import of a data export, where the deployment takes one. */
export function ExportImport({
  provider,
}: {
  readonly provider: ExportProvider
}) {
  const gate = evaluateGate(
    { requires: `social_exports.${provider.id}` },
    useCapabilities()
  )
  return gate.state === "available" ? <ExportForm provider={provider} /> : null
}
