import { useState } from "react"
import { Button } from "@/components/ui/button"
import { When } from "@/features/sessions/site-session-group"
import { wordsFor } from "@/lib/words"
import type { ArchiveMessage } from "./archive-source"
import type { Archive } from "./archive-words"
import { LaterPart, MessagePart } from "./message-part"

const ROLES = new Map([
  ["user", "User"],
  ["system", "System"],
  ["tool", "Tool"],
  ["internal", "Internal"],
  ["unknown", "Unknown role"],
])

/** One message with its parts. A page can hold only the first of them. */
export function MessageItem({
  archive,
  source,
  message: { message_id, role, created_at, parts, part_count },
}: {
  readonly archive: Archive
  /** The conversation of the message. */
  readonly source: string
  readonly message: ArchiveMessage
}) {
  const [opened, setOpened] = useState(0)
  const at = { source, message: message_id }
  const shown = parts.length + opened
  return (
    <>
      <p className="text-caption text-muted-foreground">
        <span className="font-medium text-foreground">
          {role === "assistant" ? archive.words.name : wordsFor(ROLES, role)}
        </span>
        {" · "}
        <When none="at an unknown time" value={created_at} />
      </p>
      {parts.map((part) => (
        <MessagePart archive={archive} at={at} key={part.index} part={part} />
      ))}
      {Array.from({ length: opened }, (_, step) => parts.length + step).map(
        (index) => (
          <LaterPart archive={archive} at={at} index={index} key={index} />
        )
      )}
      {shown < part_count ? (
        <Button
          className="self-start"
          onClick={() => setOpened(opened + 1)}
          size="sm"
          variant="outline"
        >
          {`Load part ${shown + 1} of ${part_count}`}
        </Button>
      ) : null}
    </>
  )
}
