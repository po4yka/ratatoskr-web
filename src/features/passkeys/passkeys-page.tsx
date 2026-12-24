import { useEffect, useMemo, useRef, useState } from "react"
import { useGateway } from "@/api/gateway/context"
import type { HttpApiError } from "@/api/gateway/errors"
import { RemovalDialog } from "@/components/removal-dialog"
import { describeWriteFailure } from "@/lib/request-failure"
import { useRemoval } from "@/lib/use-removal"
import { AddingSection } from "./adding-section"
import { PasskeyList } from "./passkey-list"
import {
  passkeysSource,
  type PasskeysSource,
  type PasskeySummary,
} from "./passkeys-source"
import { usePasskeys } from "./use-passkeys"

const LABELS = {
  keep: "Keep the passkey",
  remove: "Remove the passkey",
  pending: "Removing…",
}

/** A deployment that lost its passkeys answers 404 too, with another code. */
const isGone = (failure: unknown) =>
  (failure as Partial<HttpApiError> | null)?.code ===
  "platform.resource.not_found"

/** Removes one passkey, and resolves with what is certain after it. */
async function removePasskey(
  source: PasskeysSource,
  { passkey_id, name }: PasskeySummary
): Promise<string> {
  try {
    await source.remove(passkey_id)
    return `${name} is removed.`
  } catch (failure) {
    if (!isGone(failure)) throw failure
    return `The server does not know ${name} any more. It signs nobody in.`
  }
}

/** The sentence about what just happened. It takes the focus on request. */
function useOutcome() {
  const ref = useRef<HTMLParagraphElement>(null)
  const [outcome, setOutcome] = useState({ text: "", focus: false })
  useEffect(() => {
    if (outcome.focus) ref.current?.focus()
  }, [outcome])
  return { ref, text: outcome.text, setOutcome }
}

/** `/passkeys`: add a passkey after a recent sign-in, and remove one. */
export default function PasskeysPage() {
  const gateway = useGateway()
  const source = useMemo(() => passkeysSource(gateway), [gateway])
  const list = usePasskeys(source)
  const { ref, text, setOutcome } = useOutcome()
  const removal = useRemoval<PasskeySummary>({
    remove: (passkey) => removePasskey(source, passkey),
    onGone(passkey, sentence) {
      list.remove(passkey)
      // The dialog moves the focus when it closes.
      setOutcome({ text: sentence, focus: false })
    },
    describe: (failure) =>
      `${describeWriteFailure(failure, {
        refused: "The passkey was not removed.",
        unknown: "the passkey was removed",
      })} It may still sign you in.`,
  })

  async function refresh() {
    setOutcome({ text: "", focus: false })
    if (await list.refresh())
      setOutcome({ text: "The list is up to date.", focus: false })
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-heading font-semibold">Passkeys</h1>
      <AddingSection
        onAdded={(added) => {
          list.add(added)
          setOutcome({ text: `${added.name} is added.`, focus: true })
        }}
        source={source}
      />
      <PasskeyList
        list={list}
        onRefresh={() => void refresh()}
        onRemove={removal.ask}
      />
      <p
        className="text-body outline-none"
        ref={ref}
        role="status"
        tabIndex={-1}
      >
        {text}
      </p>
      <RemovalDialog
        labels={LABELS}
        outcomeRef={ref}
        removal={removal}
        title={`Remove ${removal.item?.name ?? "the passkey"}?`}
      >
        It signs nobody in any more. Sessions that it opened stay open, and you
        can still sign in with a code from the bot. Your device or passkey
        manager keeps its half until you remove it there too.
      </RemovalDialog>
    </section>
  )
}
