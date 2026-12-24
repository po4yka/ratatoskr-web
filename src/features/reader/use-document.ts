import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { describeLibraryFailure } from "@/lib/library-failure"
import { documentBlocks } from "./document-blocks"
import type { LibraryBlock, ReaderSource } from "./reader-source"

/** A part has at most 256 KiB, so most documents load without a question. */
const PARTS_AT_ONCE = 4

interface Loaded {
  readonly entries: readonly LibraryBlock[]
  readonly language: string | null
  /** The offset of the next part, or null after the last one. */
  readonly next: number | null
}

const NOTHING: Loaded = { entries: [], language: null, next: 0 }
const UNREADABLE = "The server gave no readable part of the document."

type Step = { readonly loaded: Loaded } | { readonly problem: string }

/** The document with the part at `offset` behind what is loaded. */
async function addPart(
  source: ReaderSource,
  {
    from,
    offset,
    signal,
  }: { from: Loaded; offset: number; signal: AbortSignal }
): Promise<Step> {
  try {
    const page = await source.part(offset, signal)
    if (page === undefined) return { problem: UNREADABLE }
    const next = page.next_offset ?? null
    // A part that leads nowhere would be asked for again and again.
    if (next !== null && next <= offset) return { problem: UNREADABLE }
    const entries = [...from.entries, ...page.blocks]
    return { loaded: { entries, language: page.language ?? null, next } }
  } catch (cause) {
    return {
      problem: describeLibraryFailure(cause, "The text could not load."),
    }
  }
}

/** The text of an analysis. What is loaded stays when a later part fails. */
export function useDocument(source: ReaderSource) {
  const [loaded, setLoaded] = useState(NOTHING)
  const [problem, setProblem] = useState<string | null>(null)
  const [pending, setPending] = useState(true)
  const request = useRef<AbortController | null>(null)

  /** Load up to four parts after those of `from`. */
  const load = useCallback(
    async (from: Loaded) => {
      request.current?.abort()
      const { signal } = (request.current = new AbortController())
      let current = from
      let failure: string | null = null
      for (let part = 0; part < PARTS_AT_ONCE; part += 1) {
        const offset = current.next
        if (offset === null || failure !== null) break
        const step = await addPart(source, { from: current, offset, signal })
        if (signal.aborted) return
        if ("problem" in step) failure = step.problem
        else setLoaded((current = step.loaded))
      }
      setProblem(failure)
      setPending(false)
    },
    [source]
  )

  useEffect(() => {
    void load(NOTHING)
    return () => request.current?.abort()
  }, [load])

  const blocks = useMemo(() => documentBlocks(loaded.entries), [loaded])
  return {
    blocks,
    language: loaded.language,
    isWhole: loaded.next === null,
    problem,
    pending,
    more() {
      setPending(true)
      setProblem(null)
      void load(loaded)
    },
  }
}

export type LoadedDocument = ReturnType<typeof useDocument>
