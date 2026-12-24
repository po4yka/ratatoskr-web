import { useRef, useState } from "react"

/**
 * The removal of one item for good: the question, the request and its answer.
 * `remove` resolves with the sentence of a removal that stands and throws when
 * none is certain. `onGone` hears only of an item that is gone.
 */
export function useRemoval<Item>({
  remove,
  onGone,
  describe,
}: {
  readonly remove: (item: Item) => Promise<string>
  readonly onGone: (item: Item, outcome: string) => void
  /** What a failure means for the item. */
  readonly describe: (failure: unknown) => string
}) {
  const [item, setItem] = useState<Item | null>(null)
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const gone = useRef(false)

  async function confirm() {
    if (item === null || pending) return
    setPending(true)
    setProblem(null)
    try {
      onGone(item, await remove(item))
      gone.current = true
      setOpen(false)
    } catch (failure) {
      setProblem(describe(failure))
    } finally {
      setPending(false)
    }
  }

  return {
    item,
    open,
    pending,
    problem,
    confirm,
    /** Whether the row that opened the question is gone with its item. */
    hasGone: () => gone.current,
    ask(target: Item) {
      gone.current = false
      setProblem(null)
      setItem(target)
      setOpen(true)
    },
    cancel() {
      // The answer decides whether the item is gone: it has to be seen.
      if (!pending) setOpen(false)
    },
  }
}
