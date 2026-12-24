import { Button } from "@/components/ui/button"
import { viewOf, type AnalysisView, type Statement } from "./analysis-result"
import type { DocumentBlock } from "./document-blocks"
import { goToPassage } from "./passages"
import type { LibraryAnalysis } from "./reader-source"

interface PassageProps {
  readonly passages: readonly string[]
  /** What the passages stand for, in the name of each control. */
  readonly of: string
  readonly blocks: readonly DocumentBlock[]
}

/** The ways to the cited blocks, also when one is not loaded. */
function Passages({ passages, of, blocks }: PassageProps) {
  const loaded = new Set(blocks.map(({ id }) => id))
  return passages.map((id, index) =>
    loaded.has(id) ? (
      <Button
        aria-label={`Passage ${index + 1} of ${of}`}
        key={id}
        onClick={() => goToPassage(blocks, id)}
        size="sm"
        variant="outline"
      >
        {`Passage ${index + 1}`}
      </Button>
    ) : (
      <p className="text-caption text-muted-foreground" key={id}>
        A passage is in the part that is not loaded.
      </p>
    )
  )
}

function Cited({
  statement: { text, passages },
  of,
  blocks,
}: Omit<PassageProps, "passages"> & { readonly statement: Statement }) {
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="break-words whitespace-pre-wrap">{text}</p>
      <div className="flex flex-wrap gap-2">
        <Passages blocks={blocks} of={of} passages={passages} />
      </div>
    </div>
  )
}

function Details({
  view: { points, statements, topics, excerpt },
  blocks,
}: {
  readonly view: AnalysisView
  readonly blocks: readonly DocumentBlock[]
}) {
  return (
    <>
      {points === null || statements.length === 0 ? null : (
        <section className="flex flex-col gap-2">
          <h3 className="text-body font-semibold">{points.title}</h3>
          <ol className="flex list-decimal flex-col gap-3 pl-5">
            {statements.map((statement, index) => (
              <li key={index}>
                <Cited
                  blocks={blocks}
                  of={`${points.name} ${index + 1}`}
                  statement={statement}
                />
              </li>
            ))}
          </ol>
        </section>
      )}
      {topics.length === 0 ? null : (
        <section className="flex flex-col gap-2">
          <h3 className="text-body font-semibold">Topics</h3>
          <ul className="flex flex-wrap gap-2">
            {topics.map((topic, index) => (
              <li
                className="rounded-lg bg-muted px-2 py-0.5 text-caption"
                key={index}
              >
                {topic}
              </li>
            ))}
          </ul>
        </section>
      )}
      {excerpt === null ? null : (
        <section className="flex flex-col gap-2">
          <h3 className="text-body font-semibold">Evidence</h3>
          <Cited blocks={blocks} of="the evidence" statement={excerpt} />
        </section>
      )}
    </>
  )
}

/** What the model made of the document, apart from the document itself. */
export function AnalysisSection({
  analysis,
  blocks,
}: {
  readonly analysis: LibraryAnalysis
  readonly blocks: readonly DocumentBlock[]
}) {
  const view = viewOf(analysis)
  return (
    <section
      aria-labelledby="analysis"
      className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 text-body shadow-subtle"
    >
      <h2 className="text-subheading font-semibold" id="analysis">
        Analysis
      </h2>
      {view === null ? (
        <p>
          This client cannot show this analysis, because it does not know the
          form {analysis.contract_version}.
        </p>
      ) : (
        <>
          <Cited blocks={blocks} of="the summary" statement={view.summary} />
          {view.limits === null ? null : <p>{view.limits}</p>}
          <Details blocks={blocks} view={view} />
        </>
      )}
    </section>
  )
}
