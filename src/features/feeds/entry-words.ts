import { spaced } from "@/lib/words"
import type { FeedEntry, FeedEntryState } from "./feeds-source"

/** The states that the list can show alone, in the order of the choice. */
export const CHOICES: Readonly<Record<FeedEntryState, string>> = {
  waiting: "Waiting for their turn",
  captured: "Saved, or tried",
  skipped: "Left out",
  known: "Older entries",
}

export const isEntryState = (value: string | null): value is FeedEntryState =>
  value !== null && Object.hasOwn(CHOICES, value)

const STATES = new Map<string, string>([
  ["known", "Not saved: it is an older entry"],
  ["waiting", "Waits for its turn"],
  ["skipped", "Not saved: it waited too long, or you deleted its page"],
])

const OPERATIONS = new Map<string, string>([
  ["succeeded", "Saved"],
  ["partially_succeeded", "Saved, but something is missing"],
  ["failed", "Not saved: the try failed"],
  ["cancelled", "Not saved: it was stopped"],
])

/** What happened to an entry. */
export function entryText({
  state,
  operation_status: status,
  item_removed: isRemoved,
}: FeedEntry) {
  if (isRemoved) return "Deleted from the library"
  if (state !== "captured") return STATES.get(state) ?? spaced(state)
  if (status == null) return "Saved before; the operation is not known any more"
  return OPERATIONS.get(status) ?? "Being saved"
}

/** Whether another request would make a new capture. */
export const canSave = ({
  state,
  operation_status: status,
  item_removed: isRemoved,
}: FeedEntry) =>
  isRemoved ||
  state !== "captured" ||
  status == null ||
  status === "failed" ||
  status === "cancelled"

export const entryTitle = ({ title }: FeedEntry) =>
  title?.trim() || "Entry without a title"
