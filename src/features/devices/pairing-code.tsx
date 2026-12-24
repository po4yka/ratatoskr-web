import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { When } from "@/features/sessions/site-session-group"
import type { PairingCodeIssued } from "./devices-source"

/** Whether the clock of this browser is past `time`. */
function useHasPassed(time: string): boolean {
  const [passed, setPassed] = useState(false)
  useEffect(() => {
    const left = new Date(time).getTime() - Date.now()
    if (Number.isNaN(left)) return
    const timer = setTimeout(() => setPassed(true), Math.max(0, left))
    return () => clearTimeout(timer)
  }, [time])
  return passed
}

function CopyButton({ text }: { readonly text: string }) {
  const [outcome, setOutcome] = useState<string | null>(null)
  async function copy() {
    try {
      // Without a secure context the browser has no `clipboard` at all.
      await navigator.clipboard.writeText(text)
      setOutcome("The code is copied.")
    } catch {
      setOutcome("The browser did not copy it. Select the code and copy it.")
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button onClick={() => void copy()} variant="outline">
        Copy the code
      </Button>
      <p className="text-body" role="status">
        {outcome}
      </p>
    </div>
  )
}

/** One pairing code, for as long as the page shows it. */
export function PairingCode({
  clientName,
  issued,
}: {
  readonly clientName: string
  readonly issued: PairingCodeIssued
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  // The clock of this browser can be wrong, so the code stays readable.
  const passed = useHasPassed(issued.expires_at)
  useEffect(() => heading.current?.focus(), [])
  return (
    <section
      aria-labelledby="pairing-code"
      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-subtle"
    >
      <h3
        className="text-subheading font-semibold outline-none"
        id="pairing-code"
        ref={heading}
        tabIndex={-1}
      >
        Code for {clientName}
      </h3>
      <p className="font-mono text-body break-all select-all">{issued.code}</p>
      <p className="text-body">
        It works once, until{" "}
        <When none="ten minutes from now" value={issued.expires_at} />. It is
        shown only here, and a new code replaces it.
      </p>
      <p className="text-body" role="status">
        {passed
          ? "This time has passed. Create a new code if the device did not pair."
          : null}
      </p>
      <CopyButton text={issued.code} />
    </section>
  )
}
