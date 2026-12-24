import type { ReactNode } from "react"
import { When } from "@/features/sessions/site-session-group"
import type { LibraryAnalysis } from "./reader-source"

const FAMILIES: Readonly<Record<string, string>> = {
  article: "Article",
  repository: "Repository",
  social: "Social post",
  ai_archive_conversation: "Archived conversation",
  ai_archive_project: "Archived project",
  note: "Note",
}

/** Platform lets only web addresses through, and this link does not rely on it. */
function webAddress(address: string | null | undefined): string | null {
  const url = URL.canParse(address ?? "") ? new URL(address ?? "") : null
  return url?.protocol === "https:" || url?.protocol === "http:"
    ? url.href
    : null
}

function Fact({
  name,
  children,
}: {
  readonly name: string
  readonly children: ReactNode
}) {
  return (
    <div>
      <dt className="text-caption text-muted-foreground">{name}</dt>
      <dd className="mt-1 break-all">{children}</dd>
    </div>
  )
}

/** Where the document and its analysis come from. */
export function ProvenanceSection({
  analysis,
}: {
  readonly analysis: LibraryAnalysis
}) {
  const { family, provider, model, analyzed_at } = analysis
  const address = webAddress(analysis.source_url)
  return (
    <section
      aria-labelledby="provenance"
      className="rounded-xl border border-border bg-card p-5 shadow-subtle"
    >
      <h2 className="text-subheading font-semibold" id="provenance">
        Provenance
      </h2>
      <dl className="mt-3 grid gap-3 text-body sm:grid-cols-2">
        <Fact name="Source">
          {address === null ? (
            "The source has no web address."
          ) : (
            <a
              className="inline-block min-h-7 underline-offset-4 hover:underline"
              href={address}
              rel="noopener noreferrer"
            >
              {address}
            </a>
          )}
        </Fact>
        <Fact name="Kind">
          {Object.hasOwn(FAMILIES, family) ? FAMILIES[family] : family}
        </Fact>
        <Fact name="Analyzed">
          <When none="at an unknown time" value={analyzed_at} />
        </Fact>
        <Fact name="Analyzed by">{`${provider}, ${model}`}</Fact>
      </dl>
    </section>
  )
}
