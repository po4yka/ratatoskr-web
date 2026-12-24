import { useState } from "react"
import { SignOutDialog } from "@/components/shell/sign-out-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { supportsPasskeys } from "@/auth/webauthn"
import type { PasskeysSource, PasskeySummary } from "./passkeys-source"
import { useAdding } from "./use-adding"

/** The way out of an old sign-in: only a new one lets the user add a passkey. */
function SignInAgain() {
  const [leaving, setLeaving] = useState(false)
  return (
    <>
      <Button
        className="self-start"
        onClick={() => setLeaving(true)}
        type="button"
        variant="outline"
      >
        Sign out…
      </Button>
      <SignOutDialog onOpenChange={setLeaving} open={leaving} />
    </>
  )
}

function AddingForm({
  source,
  onAdded,
}: {
  readonly source: PasskeysSource
  readonly onAdded: (added: PasskeySummary) => void
}) {
  const { field, pending, problem, submit } = useAdding(source, onAdded)
  return (
    <>
      <form
        className="flex flex-col items-start gap-3"
        onSubmit={(event) => void submit(event)}
      >
        <div className="flex w-full max-w-sm flex-col gap-2">
          <Label htmlFor="passkey-name">Name</Label>
          <Input
            aria-describedby="passkey-problem passkey-name-help"
            aria-invalid={problem?.about === "name" || undefined}
            autoComplete="off"
            id="passkey-name"
            readOnly={pending}
            ref={field}
            required={true}
          />
          <p
            className="text-caption text-muted-foreground"
            id="passkey-name-help"
          >
            A name that tells you later where the passkey is, for example the
            name of the device.
          </p>
        </div>
        {problem !== null && (
          <p
            className="rounded-lg border border-destructive/30 bg-card p-3 text-body text-destructive"
            id="passkey-problem"
            role="alert"
          >
            {problem.text}
          </p>
        )}
        <Button disabled={pending} type="submit">
          {pending ? "Waiting for the passkey…" : "Add a passkey"}
        </Button>
      </form>
      {problem?.about === "old-sign-in" ? <SignInAgain /> : null}
    </>
  )
}

/** Adds a passkey of this browser, or says why this browser cannot. */
export function AddingSection(props: {
  readonly source: PasskeysSource
  readonly onAdded: (added: PasskeySummary) => void
}) {
  return (
    <section aria-labelledby="add-passkey" className="flex flex-col gap-3">
      <h2 className="text-heading-sm font-semibold" id="add-passkey">
        Add a passkey
      </h2>
      <p className="text-body">
        A passkey signs you in with the lock of your device or a security key,
        without a code from the bot. The code from the bot keeps working.
      </p>
      {supportsPasskeys() ? (
        <AddingForm {...props} />
      ) : (
        <p className="text-body">
          This browser cannot add a passkey. Use a newer one.
        </p>
      )}
    </section>
  )
}
