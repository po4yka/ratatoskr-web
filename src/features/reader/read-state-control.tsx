import { useCapabilities } from "@/capabilities/capabilities-context"
import { evaluateGate } from "@/capabilities/gating"
import type { ReaderSource, ReadState } from "./reader-source"
import { StoredState } from "./stored-state"

const READ = { is: "Read", done: "Marked as read.", ask: "Mark as read" }
const UNREAD = {
  is: "Unread",
  done: "Marked as unread.",
  ask: "Mark as unread",
}

/** Whether the user has read the analysis, as the server knows it. */
export function ReadStateControl({
  source,
  initial,
}: {
  readonly source: ReaderSource
  readonly initial: ReadState
}) {
  const gate = evaluateGate(
    { requires: "library.read_state" },
    useCapabilities()
  )
  if (gate.state !== "available")
    return (
      <div className="flex flex-wrap items-center gap-3 text-body">
        <p>{initial === "read" ? READ.is : UNREAD.is}</p>
        <p className="text-muted-foreground">
          Your deployment does not store what you read at the moment.
        </p>
      </div>
    )
  return (
    <StoredState
      initial={initial === "read"}
      off={UNREAD}
      on={READ}
      onStore={async (isRead) => {
        const state = await source.setReadState(isRead ? "read" : "unread")
        return state === "read"
      }}
      subject="read state"
    />
  )
}
