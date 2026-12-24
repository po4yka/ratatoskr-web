import { Button } from "@/components/ui/button"
import { When } from "@/features/sessions/site-session-group"
import type { PasskeySummary } from "./passkeys-source"
import type { usePasskeys } from "./use-passkeys"

interface PasskeyActions {
  readonly onRemove: (passkey: PasskeySummary) => void
}

function PasskeyRow({
  passkey,
  onRemove,
}: PasskeyActions & { readonly passkey: PasskeySummary }) {
  const { name, created_at, last_used_at } = passkey
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-body font-medium break-words">{name}</p>
        <p className="text-body text-muted-foreground">
          Added <When none="at an unknown time" value={created_at} />. Last
          sign-in: <When none="not yet" value={last_used_at} />.
        </p>
      </div>
      <Button
        aria-label={`Remove ${name}`}
        onClick={() => onRemove(passkey)}
        variant="outline"
      >
        Remove
      </Button>
    </li>
  )
}

function Rows({
  passkeys,
  onRemove,
}: PasskeyActions & { readonly passkeys: readonly PasskeySummary[] }) {
  if (passkeys.length === 0)
    return <p className="text-body">You have no passkey.</p>
  return (
    <ul aria-label="Your passkeys" className="flex flex-col gap-2">
      {passkeys.map((passkey) => (
        <PasskeyRow
          key={passkey.passkey_id}
          onRemove={onRemove}
          passkey={passkey}
        />
      ))}
    </ul>
  )
}

/** The passkeys, and what the page says about loading them. */
export function PasskeyList({
  list: { passkeys, problem, pending },
  onRefresh,
  onRemove,
}: PasskeyActions & {
  readonly list: ReturnType<typeof usePasskeys>
  readonly onRefresh: () => void
}) {
  const hasFailed = passkeys === null && problem !== null
  return (
    <section aria-labelledby="your-passkeys" className="flex flex-col gap-3">
      <h2 className="text-heading-sm font-semibold" id="your-passkeys">
        Your passkeys
      </h2>
      {passkeys === null ? null : (
        <Rows onRemove={onRemove} passkeys={passkeys} />
      )}
      {pending ? <p role="status">Loading the passkeys</p> : null}
      {problem === null ? null : (
        <p
          className="rounded-lg border border-destructive/30 bg-card p-3 text-body text-destructive"
          role="alert"
        >
          {problem}
        </p>
      )}
      <Button
        className="self-start"
        disabled={pending}
        onClick={onRefresh}
        variant="outline"
      >
        {hasFailed ? "Try again" : "Refresh the list"}
      </Button>
    </section>
  )
}
