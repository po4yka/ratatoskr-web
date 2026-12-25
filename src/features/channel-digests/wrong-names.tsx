import { useCallback } from "react"
import { useList } from "@/lib/use-list"
import type { ChannelSubscription } from "./digests-source"
import { useDigestsSource } from "./use-digests-source"

const isWrong = ({ enabled, read_state }: ChannelSubscription) =>
  enabled && read_state === "not_found"

/** The channels to correct. The operation itself does not name them. */
export function WrongNames() {
  const source = useDigestsSource()
  const { value, pending } = useList(
    useCallback(
      (signal: AbortSignal) => source.subscriptions(null, signal),
      [source]
    )
  )
  if (pending) return null
  const names = (value?.items ?? [])
    .filter(isWrong)
    .map(({ channel_username: name }) => `@${name}`)
  return (
    <p className="text-body break-words">
      {names.length === 0
        ? "Correct the names on the page of the channel digests."
        : `Correct ${names.join(", ")}: switch ${names.length === 1 ? "it" : "each"} off, and add the channel by its right name.`}
    </p>
  )
}
