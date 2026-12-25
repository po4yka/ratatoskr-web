import { useRef } from "react"
import { flushSync } from "react-dom"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useFileCapture } from "./use-file-capture"

const inMib = (bytes: number) => (bytes / 1024 / 1024).toFixed(1)

function Progress({ sent, size }: { sent: number; size: number }) {
  return (
    <div className="mt-4 flex flex-col gap-1">
      <progress
        aria-label="Part of the file that is sent"
        className="h-2 w-full accent-primary"
        max={size}
        value={sent}
      />
      <p className="text-caption text-muted-foreground">
        {sent < size
          ? `${inMib(sent)} of ${inMib(size)} MiB sent`
          : "The file is sent. The server checks it."}
      </p>
    </div>
  )
}

function Failure({ children }: { readonly children: string | null }) {
  return children === null ? null : (
    <p className="mt-2 text-body text-destructive" id="file-error" role="alert">
      {children}
    </p>
  )
}

/** Sends a PDF file from this device for capture. */
export function FileCapture() {
  const { size, error, sent, stopped, choose, submit, stop } = useFileCapture()
  const outcome = useRef<HTMLParagraphElement>(null)
  const pending = sent !== null

  return (
    <form
      aria-labelledby="file-capture"
      className="rounded-xl border border-border bg-card p-5 shadow-subtle"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <h2 className="text-heading-sm font-semibold" id="file-capture">
        Capture a PDF file
      </h2>
      <label className="mt-3 block text-body font-medium" htmlFor="file">
        PDF file
      </label>
      <Input
        accept="application/pdf,.pdf"
        aria-describedby={error === null ? "file-help" : "file-help file-error"}
        aria-invalid={error !== null}
        className="mt-2"
        disabled={pending}
        id="file"
        onChange={(event) => choose(event.target.files?.[0] ?? null)}
        required={true}
        type="file"
      />
      <p className="mt-2 text-caption text-muted-foreground" id="file-help">
        One file of at most 50 MiB. Keep this page open while it is sent.
      </p>
      <Failure>{error}</Failure>
      {pending ? <Progress sent={sent} size={size} /> : null}
      <p
        className="mt-2 text-body outline-none empty:hidden"
        ref={outcome}
        role="status"
        tabIndex={-1}
      >
        {stopped ? "You stopped it. Nothing is captured." : null}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={pending} type="submit">
          {pending ? "Sending the file…" : "Capture file"}
        </Button>
        {/* After the last chunk the capture can have started. */}
        {pending && sent < size ? (
          <Button
            onClick={() => {
              // The button goes, so the focus moves to what happened.
              flushSync(stop)
              outcome.current?.focus()
            }}
            type="button"
            variant="outline"
          >
            Stop sending
          </Button>
        ) : null}
      </div>
    </form>
  )
}
