import { useRef, useState } from "react"
import { useGateway } from "@/api/gateway/context"
import type { components } from "@/api/generated/schema"
import { RemovalDialog } from "@/components/removal-dialog"
import { Button } from "@/components/ui/button"
import { bringBack } from "@/features/library-item/item-requests"
import { describeWriteFailure } from "@/lib/request-failure"
import { useRemoval } from "@/lib/use-removal"
import type { SourceFamily } from "./source-analysis"

type State = components["schemas"]["ReturnState"]

const ARCHIVE =
  "The archive gives no text for it: it was not offered for an analysis, cannot be read, or is too large."

/** What the user can change when the service does not hand the source over. */
const WAYS: Readonly<Record<SourceFamily, string>> = {
  repository: "Track the repository, and its analysis follows.",
  note: "Renew the login of the vault if it expired, include the folder of the note in the analysis, or make the file smaller if it is too large.",
  social:
    "Connect the account again if it is disconnected. If it is connected, the text of the post is not here yet.",
  ai_archive_conversation: ARCHIVE,
  ai_archive_project: ARCHIVE,
}

const OUTCOMES: Readonly<Record<State, (family: SourceFamily) => string>> = {
  requested: () =>
    "The source came back. It is being analysed and appears in the library after that.",
  not_available: (family) =>
    `The source may come back, but its service does not hand it over now. ${WAYS[family]}`,
  source_gone: () =>
    "The source may come back, but its service does not have this source any more.",
  waiting: () =>
    "The source may come back, but its service does not answer now. The server asks it again for a day, and the source appears in the library after the answer.",
  when_changed: () =>
    "The source may come back. It appears in the library when its content changes.",
}

/** A source that its user deleted, and the way to have it again. */
export function SourceReturn(source: {
  readonly family: SourceFamily
  readonly sourceId: string
}) {
  const gateway = useGateway()
  const outcome = useRef<HTMLParagraphElement>(null)
  const [state, setState] = useState<State | null>(null)
  const question = useRemoval<typeof source>({
    async remove(item) {
      setState(await bringBack(gateway, item))
      return ""
    },
    onGone: () => undefined,
    describe: (failure) =>
      describeWriteFailure(failure, {
        refused: "The source did not come back.",
        unknown: "the source comes back",
      }),
  })
  return (
    <div className="flex flex-col items-start gap-3">
      <p
        className="text-body outline-none"
        ref={outcome}
        role="status"
        tabIndex={-1}
      >
        {state === null
          ? "You deleted this source from the library."
          : (OUTCOMES[state]?.(source.family) ??
            "The source came back to the library.")}
      </p>
      {state === null ? (
        <Button onClick={() => question.ask(source)} variant="outline">
          Bring back…
        </Button>
      ) : null}
      <RemovalDialog
        labels={{
          keep: "Not now",
          remove: "Bring back",
          pending: "Asking the server…",
        }}
        outcomeRef={outcome}
        removal={question}
        title="Bring this source back to the library?"
        variant="default"
      >
        It is analysed again, which is another paid call of a model. The tags
        and highlights of the deleted item do not come back.
      </RemovalDialog>
    </div>
  )
}
