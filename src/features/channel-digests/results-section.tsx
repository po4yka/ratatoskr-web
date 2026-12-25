import { useCallback } from "react"
import { Card } from "@/components/card"
import { CursorList } from "@/components/cursor-list"
import { PlainLink } from "@/components/plain-link"
import { useCursorList } from "@/lib/use-cursor-list"
import {
  describeDigestsFailure,
  digestTitle,
  originText,
  outcomeText,
} from "./digest-words"
import type { digestsSource } from "./digests-source"

/** The digests that were made, the newest first. */
export function ResultsSection({
  source,
}: {
  readonly source: ReturnType<typeof digestsSource>
}) {
  const list = useCursorList(
    useCallback(
      (cursor: string | null, signal: AbortSignal) =>
        source.results(cursor, signal),
      [source]
    ),
    true
  )
  return (
    <Card title="Digests">
      <p className="text-caption text-muted-foreground">
        A run that found no post, or that failed before the summary, is not
        here. For a digest that you asked for, its operation says what happened.
      </p>
      <CursorList
        describe={(failure) =>
          describeDigestsFailure(failure, "The digests could not load.")
        }
        empty="No digest is here yet."
        label="Digests"
        list={list}
      >
        {(digest) => (
          <li
            className="flex flex-col gap-1 border-t border-border pt-3 first:border-t-0 first:pt-0"
            key={digest.result_id}
          >
            <PlainLink to={`/digests/${digest.result_id}`}>
              {digestTitle(digest)}
            </PlainLink>
            <p className="text-caption">{outcomeText(digest)}</p>
            <p className="text-caption text-muted-foreground">
              {originText(digest)}
            </p>
          </li>
        )}
      </CursorList>
    </Card>
  )
}
