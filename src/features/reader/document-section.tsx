import { Button } from "@/components/ui/button"
import { Blocks } from "./reader-blocks"
import type { ReaderPreferences } from "./reader-preferences"
import type { LoadedDocument } from "./use-document"

const TEXT_SIZES: Readonly<Record<ReaderPreferences["fontScale"], string>> = {
  default: "max-w-3xl text-body-lg",
  large: "max-w-3xl text-subheading",
  xlarge: "max-w-3xl text-heading-sm",
}

/** The language that the source declared, when it can be one. */
const languageTag = (language: string | null) =>
  /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(language ?? "")
    ? (language ?? undefined)
    : undefined

function Rest({
  document: { blocks, problem, pending, isWhole, more },
}: {
  readonly document: LoadedDocument
}) {
  if (pending) return <p role="status">Loading the text</p>
  if (isWhole) return null
  return (
    <div className="flex flex-col items-start gap-3">
      {problem === null ? (
        <p className="text-body">The document goes on.</p>
      ) : (
        <p
          className="rounded-lg border border-destructive/30 bg-card p-3 text-body text-destructive"
          role="alert"
        >
          {blocks.length === 0
            ? problem
            : `The rest of the document is missing. ${problem}`}
        </p>
      )}
      <Button onClick={more} variant="outline">
        {blocks.length === 0 ? "Load the text" : "Load the rest"}
      </Button>
    </div>
  )
}

/** The exact text that the analysis was made from. */
export function DocumentSection({
  document,
  preferences,
}: {
  readonly document: LoadedDocument
  readonly preferences: ReaderPreferences
}) {
  const { blocks, language, isWhole } = document
  return (
    <section aria-labelledby="document" className="flex flex-col gap-4">
      <h2 className="text-subheading font-semibold" id="document">
        Text
      </h2>
      {blocks.length === 0 && !isWhole ? null : (
        <article
          aria-labelledby="document"
          className={`mx-auto flex w-full flex-col gap-5 ${TEXT_SIZES[preferences.fontScale]}`}
          data-reader-content
          data-reader-font={preferences.fontFamily}
          data-reader-line-height={preferences.lineHeight}
          data-reader-measure={preferences.measure}
          lang={languageTag(language)}
        >
          {blocks.length === 0 ? (
            <p>The document has no text.</p>
          ) : (
            <Blocks blocks={blocks} />
          )}
        </article>
      )}
      <Rest document={document} />
    </section>
  )
}
