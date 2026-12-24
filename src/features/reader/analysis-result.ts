import { isRecord, listOf, textOf, textsOf } from "./open-values"
import type { LibraryAnalysis } from "./reader-source"

/** A statement of the analysis with the blocks that it stands on. */
export interface Statement {
  readonly text: string
  readonly passages: readonly string[]
}

/** What the page shows of a result. */
export interface AnalysisView {
  readonly summary: Statement
  readonly points: { readonly title: string; readonly name: string } | null
  readonly statements: readonly Statement[]
  readonly topics: readonly string[]
  readonly excerpt: Statement | null
  /** What the analysis says about its own limits. */
  readonly limits: string | null
}

const POINTS: Readonly<
  Record<string, { field: string; title: string; name: string }>
> = {
  article_v1: { field: "key_points", title: "Key points", name: "key point" },
  archive_analysis_v1: {
    field: "decisions",
    title: "Decisions",
    name: "decision",
  },
}

const KNOWN: ReadonlySet<string> = new Set([
  ...Object.keys(POINTS),
  "repository_analysis_v1",
  "social_analysis_v1",
  "archive_project_analysis_v1",
  "note_analysis_v1",
])

function limitsOf(result: Record<string, unknown>): string | null {
  if (result.confidence === "limited")
    return "The post has little text of its own, which leaves much uncertain."
  if (result.readme_evidence === "absent")
    return "The repository had no README, so the analysis knows only its description."
  return null
}

/** The result in the terms of the page, or null for a form it does not know. */
export function viewOf(analysis: LibraryAnalysis): AnalysisView | null {
  const { result, citations, contract_version } = analysis
  const summary = textOf(result.summary)
  if (!KNOWN.has(contract_version) || summary === null) return null

  const statement = (text: string, path: string): Statement => ({
    text,
    passages: citations
      .filter((citation) => citation.path === path)
      .map(({ block_id }) => block_id),
  })
  const points = Object.hasOwn(POINTS, contract_version)
    ? POINTS[contract_version]
    : null
  const excerpt = textOf(result.evidence_excerpt)
  return {
    summary: statement(summary, "/summary"),
    points,
    statements:
      points === null
        ? []
        : listOf(result[points.field]).map((point, index) =>
            statement(
              (isRecord(point) ? textOf(point.text) : null) ?? "",
              `/${points.field}/${index}`
            )
          ),
    topics: textsOf(result.topics),
    excerpt: excerpt === null ? null : statement(excerpt, "/evidence_excerpt"),
    limits: limitsOf(result),
  }
}
