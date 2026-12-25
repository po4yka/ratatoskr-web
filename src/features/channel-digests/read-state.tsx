import { When } from "@/features/sessions/site-session-group"
import { spaced } from "@/lib/words"
import type { ChannelSubscription } from "./digests-source"

const STATES = new Map<string, string>([
  ["available", "Telegram knows it, as of"],
  ["not_found", "Telegram knows no public channel with this name, as of"],
  ["unavailable", "Telegram has not answered about it yet, last tried"],
])

/** What Telegram last answered about a channel, and when. */
export function ReadState({
  channel: { read_state: state, read_state_at: at },
}: {
  readonly channel: ChannelSubscription
}) {
  return (
    <p
      className={
        state === "not_found"
          ? "text-caption text-destructive"
          : "text-caption text-muted-foreground"
      }
    >
      {state === "not_read_yet" ? (
        "No digest has asked Telegram for it yet."
      ) : (
        <>
          {`${STATES.get(state) ?? `Telegram: ${spaced(state)},`} `}
          <When none="an unknown time" value={at} />
        </>
      )}
    </p>
  )
}
