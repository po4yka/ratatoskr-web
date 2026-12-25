import { useCallback, useMemo, useState } from "react"
import { CursorFoot } from "@/components/cursor-list"
import { Button } from "@/components/ui/button"
import { useCursorList } from "@/lib/use-cursor-list"
import { pathOf, wayTo, type Step } from "./branches"
import { describeArchive, type Archive } from "./archive-words"
import { MessageItem } from "./message-item"
import { ShownBranch } from "./shown-branch"

/** Where the reader stands at a fork, and the way to the other messages. */
function Alternatives({
  step: { message, alternatives },
  onChoose,
}: {
  readonly step: Step
  readonly onChoose: (message: string) => void
}) {
  const place = alternatives.indexOf(message.message_id)
  const go = (label: string, next: string | undefined) => (
    <Button
      aria-label={`${label} alternative`}
      className="aria-disabled:opacity-50"
      disabled={next === undefined}
      focusableWhenDisabled
      onClick={() => next !== undefined && onChoose(next)}
      size="sm"
      variant="outline"
    >
      {label}
    </Button>
  )
  return (
    <div className="flex flex-wrap items-center gap-3">
      {go("Previous", alternatives[place - 1])}
      <span className="text-caption" role="status">
        {`Alternative ${place + 1} of ${alternatives.length}`}
      </span>
      {go("Next", alternatives[place + 1])}
    </div>
  )
}

function hiddenText(count: number): string {
  return count === 1
    ? "1 loaded message is in another branch."
    : `${count} loaded messages are in other branches.`
}

/** The messages of a conversation, one branch at a time. */
export function Messages({
  archive,
  source,
  shown,
}: {
  readonly archive: Archive
  /** The conversation. */
  readonly source: string
  /** The last message of the branch that the provider showed, if it says so. */
  readonly shown: string | null
}) {
  const { reads, words } = archive
  const list = useCursorList(
    useCallback(
      (cursor: string | null, signal: AbortSignal) =>
        reads.messages(source, { cursor, signal }),
      [reads, source]
    )
  )
  const { items, isLoaded, hasMore, more } = list
  const [choices, setChoices] = useState<ReadonlyMap<string, string>>(new Map())
  const path = useMemo(
    () => pathOf(items, new Map([...wayTo(items, shown), ...choices])),
    [items, shown, choices]
  )
  const hidden = items.length - path.length

  function loadMore() {
    // A newer alternative that arrives must not take the branch of the reader.
    setChoices(
      new Map([
        ...choices,
        ...path.map(
          ({ parent, message }) => [parent, message.message_id] as const
        ),
      ])
    )
    more()
  }

  return (
    <>
      {isLoaded && items.length === 0 && !hasMore ? (
        <p className="text-body">The archive has no message of it.</p>
      ) : null}
      {hidden === 0 ? null : (
        <p className="text-body text-muted-foreground">{hiddenText(hidden)}</p>
      )}
      {hidden === 0 || shown === null ? null : (
        <ShownBranch
          hasMore={hasMore}
          isLoaded={items.some(({ message_id }) => message_id === shown)}
          isOpen={path.some(({ message }) => message.message_id === shown)}
          name={words.name}
          onOpen={() => setChoices(new Map())}
        />
      )}
      {path.length === 0 ? null : (
        <ol aria-label="Messages" className="flex flex-col gap-3">
          {path.map((step) => (
            // The place of the fork, so that its buttons keep the focus.
            <li
              className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-subtle"
              key={step.parent}
            >
              {step.alternatives.length === 1 ? null : (
                <Alternatives
                  onChoose={(message) =>
                    setChoices(new Map(choices).set(step.parent, message))
                  }
                  step={step}
                />
              )}
              <MessageItem
                archive={archive}
                key={step.message.message_id}
                message={step.message}
                source={source}
              />
            </li>
          ))}
        </ol>
      )}
      <CursorFoot
        describe={(failure) =>
          describeArchive(words)(failure, "The messages could not load.")
        }
        label="Messages"
        list={list}
        onMore={loadMore}
      />
    </>
  )
}
