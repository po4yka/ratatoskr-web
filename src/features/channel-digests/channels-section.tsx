import { useState } from "react"
import { Card } from "@/components/card"
import { CursorList } from "@/components/cursor-list"
import { Button } from "@/components/ui/button"
import { useIdempotencyKey } from "@/features/notes/use-idempotency-key"
import { describeWriteFailure } from "@/lib/request-failure"
import type { useCursorList } from "@/lib/use-cursor-list"
import { AppliedChange, type ChannelChange } from "./applied-change"
import { ChannelForm } from "./channel-form"
import { describeDigestsFailure } from "./digest-words"
import type { ChannelSubscription, digestsSource } from "./digests-source"
import { ReadState } from "./read-state"

type Source = ReturnType<typeof digestsSource>

/** Sends one change at a time. `change` is the last one that the server took. */
function useChannelChange(source: Source) {
  const idempotency = useIdempotencyKey()
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [change, setChange] = useState<ChannelChange | null>(null)

  async function set(name: string, isOn: boolean): Promise<boolean> {
    if (pending) return false
    setPending(true)
    setProblem(null)
    const state = isOn ? "active" : "inactive"
    try {
      const key = idempotency.keyFor(`${name} ${state}`)
      const operation = await source.set({ name, state, key })
      idempotency.accepted()
      setChange({ name, isOn, operation })
      return true
    } catch (failure) {
      setChange(null)
      setProblem(
        describeWriteFailure(failure, {
          refused: `The server did not take the change of @${name}.`,
          unknown: `@${name} changed`,
        })
      )
      return false
    } finally {
      setPending(false)
    }
  }
  return { pending, problem, change, set }
}

function ChannelRow({
  channel,
  pending,
  onSet,
}: {
  readonly channel: ChannelSubscription
  readonly pending: boolean
  readonly onSet: (isOn: boolean) => void
}) {
  const { channel_username: name, enabled } = channel
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 first:border-t-0 first:pt-0">
      <div className="flex min-w-0 flex-col gap-1">
        <a
          className="inline-flex min-h-7 max-w-full items-center self-start text-body font-medium underline-offset-4 hover:underline"
          href={`https://t.me/${encodeURIComponent(name)}`}
          rel="noreferrer noopener"
          target="_blank"
        >
          <span className="min-w-0 break-words">{`@${name}`}</span>
        </a>
        <p className="text-caption text-muted-foreground">
          {enabled ? "In new digests" : "Not in new digests"}
        </p>
        <ReadState channel={channel} />
      </div>
      <Button
        aria-label={`Switch ${enabled ? "off" : "on"} @${name}`}
        disabled={pending}
        focusableWhenDisabled
        onClick={() => onSet(!enabled)}
        variant="outline"
      >
        {enabled ? "Switch off" : "Switch on"}
      </Button>
    </li>
  )
}

/** The channels of the user, and the way to add one or to switch it. */
export function ChannelsSection({
  source,
  list,
}: {
  readonly source: Source
  readonly list: ReturnType<typeof useCursorList<ChannelSubscription>>
}) {
  const change = useChannelChange(source)
  return (
    <Card title="Channels">
      <ChannelForm
        onAdd={(name) => change.set(name, true)}
        pending={change.pending}
      />
      {change.problem === null ? null : (
        <p
          className="rounded-lg border border-destructive/30 bg-card p-3 text-body text-destructive"
          role="alert"
        >
          {change.problem}
        </p>
      )}
      {change.change === null ? null : (
        <AppliedChange
          change={change.change}
          key={change.change.operation}
          onEnd={list.refresh}
        />
      )}
      <CursorList
        describe={(failure) =>
          describeDigestsFailure(failure, "The channels could not load.")
        }
        empty="You have no channel."
        label="Channels"
        list={list}
      >
        {(channel) => (
          <ChannelRow
            channel={channel}
            key={channel.subscription_id}
            onSet={(isOn) => void change.set(channel.channel_username, isOn)}
            pending={change.pending}
          />
        )}
      </CursorList>
    </Card>
  )
}
