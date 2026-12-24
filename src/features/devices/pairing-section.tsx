import { useState } from "react"
import { Button } from "@/components/ui/button"
import { describeWriteFailure } from "@/lib/request-failure"
import type { DevicesSource, PairingCodeIssued } from "./devices-source"
import { PairingCode } from "./pairing-code"

/** The clients that this page pairs, by the device kind of the contract. */
const CLIENTS = [
  { kind: "browser_extension", name: "the browser extension" },
  { kind: "mobile", name: "the mobile app" },
] as const

type Client = (typeof CLIENTS)[number]

interface Shown {
  readonly client: Client
  readonly issued: PairingCodeIssued
}

/**
 * The creation of a pairing code. The code lives in this state alone: the
 * server shows it once, and it is as good as a sign-in until it expires.
 */
function usePairingCode(source: DevicesSource) {
  const [shown, setShown] = useState<Shown | null>(null)
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function create(client: Client) {
    setPending(true)
    setProblem(null)
    // The server sets the code before this one aside.
    setShown(null)
    try {
      const issued = await source.createCode(client.kind)
      if (issued === undefined) setProblem("No code was created.")
      else setShown({ client, issued })
    } catch (failure) {
      setProblem(
        describeWriteFailure(failure, {
          refused: "No code was created.",
          unknown: "a code was created. Create a new one: it replaces the last",
        })
      )
    } finally {
      setPending(false)
    }
  }

  return { shown, pending, problem, create }
}

/** Creates a code that connects one new device, and shows it once. */
export function PairingSection({ source }: { readonly source: DevicesSource }) {
  const { shown, pending, problem, create } = usePairingCode(source)
  return (
    <section aria-labelledby="pair-device" className="flex flex-col gap-3">
      <h2 className="text-heading-sm font-semibold" id="pair-device">
        Pair a device
      </h2>
      <p className="text-body">
        Create a code here, then enter it in the extension or the app together
        with the address of this server. Whoever enters the code gets access to
        your archive, until you revoke the device. Do not give it to anybody.
      </p>
      <div className="flex flex-wrap gap-2">
        {CLIENTS.map((client) => (
          <Button
            disabled={pending}
            key={client.kind}
            onClick={() => void create(client)}
            variant="outline"
          >
            {`Pair ${client.name}`}
          </Button>
        ))}
      </div>
      {pending ? <p role="status">Creating the code</p> : null}
      {problem === null ? null : (
        <p
          className="rounded-lg border border-destructive/30 bg-card p-3 text-body text-destructive"
          role="alert"
        >
          {problem}
        </p>
      )}
      {shown === null ? null : (
        <PairingCode clientName={shown.client.name} issued={shown.issued} />
      )}
    </section>
  )
}
