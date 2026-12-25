import { Problem } from "@/components/problem"
import { Button } from "@/components/ui/button"
import { useLongText, type TextPage } from "@/lib/use-long-text"

/** A text of other people or of a model. It is shown as text, never as markup. */
export function LongText({
  first,
  isCode = false,
  describe,
  load,
}: {
  readonly first: TextPage
  readonly isCode?: boolean
  readonly describe: (failure: unknown, fallback: string) => string
  readonly load: (
    cursor: string | null,
    signal: AbortSignal
  ) => Promise<TextPage>
}) {
  const { text, hasMore, failure, pending, more } = useLongText(first, load)
  const look = isCode ? "rounded-lg bg-muted p-3 font-mono text-caption" : ""
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p className={`text-body break-words whitespace-pre-wrap ${look}`}>
        {text}
      </p>
      {failure === null ? null : (
        <Problem onRetry={more}>
          {describe(failure, "The text could not load.")}
        </Problem>
      )}
      {hasMore && failure === null ? (
        <Button
          className="self-start aria-disabled:opacity-50"
          disabled={pending}
          focusableWhenDisabled
          onClick={more}
          size="sm"
          variant="outline"
        >
          Load more of this text
        </Button>
      ) : null}
    </div>
  )
}
