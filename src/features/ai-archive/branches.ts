import type { ArchiveMessage } from "./archive-source"

export interface Step {
  readonly message: ArchiveMessage
  /** What the choice between the alternatives belongs to. */
  readonly parent: string
  /** The ids of the messages with the same parent, this one included. */
  readonly alternatives: readonly string[]
}

/** The parent of a message without one, or with one that is not loaded. */
const START = ""

function byParent(messages: readonly ArchiveMessage[]) {
  const loaded = new Set(messages.map(({ message_id }) => message_id))
  const children = new Map<string, ArchiveMessage[]>()
  for (const message of messages) {
    const parent = message.parent_message_id ?? START
    const key = loaded.has(parent) ? parent : START
    children.set(key, [...(children.get(key) ?? []), message])
  }
  return children
}

/**
 * One way through a conversation, from its start to a last message. At each
 * fork it takes the choice of the reader, and without one the newest message.
 */
export function pathOf(
  messages: readonly ArchiveMessage[],
  choices: ReadonlyMap<string, string>
): readonly Step[] {
  // An old export names no parent at all, and its messages are one line.
  if (messages.every(({ parent_message_id }) => parent_message_id === null))
    return messages.map((message) => ({
      message,
      parent: message.message_id,
      alternatives: [message.message_id],
    }))

  const children = byParent(messages)
  const path: Step[] = []
  let parent = START
  // A message has one parent, so no message comes twice on a way from a start.
  for (;;) {
    const next = children.get(parent)
    if (next === undefined) return path
    const choice = choices.get(parent)
    const message =
      next.find(({ message_id }) => message_id === choice) ??
      next[next.length - 1]
    path.push({
      message,
      parent,
      alternatives: next.map(({ message_id }) => message_id),
    })
    parent = message.message_id
  }
}

/** The choices that lead from the start to one message, as far as it is loaded. */
export function wayTo(
  messages: readonly ArchiveMessage[],
  last: string | null
): ReadonlyMap<string, string> {
  const loaded = new Map(messages.map((item) => [item.message_id, item]))
  const way = new Map<string, string>()
  let message = loaded.get(last ?? START)
  while (message !== undefined) {
    const next = loaded.get(message.parent_message_id ?? START)
    const parent = next?.message_id ?? START
    // Messages that name each other as parents have no start.
    if (way.has(parent)) break
    way.set(parent, message.message_id)
    message = next
  }
  return way
}
