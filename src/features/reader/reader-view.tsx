import { Button } from "@/components/ui/button"
import {
  ItemActions,
  NewerAnalysis,
} from "@/features/library-item/item-actions"
import { AnalysisSection } from "./analysis-section"
import { CollectSection } from "./collect-section"
import { DocumentSection } from "./document-section"
import { FavoriteControl } from "./favorite-control"
import { ProvenanceSection } from "./provenance-section"
import { ReadStateControl } from "./read-state-control"
import type { ReaderPreferences } from "./reader-preferences"
import { ReaderSettings } from "./reader-settings"
import type { LibraryAnalysis, ReaderSource } from "./reader-source"
import { TagsSection } from "./tags-section"
import { useDocument } from "./use-document"
import { useReadingProgress } from "./use-reading-progress"

/** An analysis with its document. The text loads after the analysis. */
export function ReaderView({
  analysis,
  source,
  preferences,
  onPreferences,
}: {
  readonly analysis: LibraryAnalysis
  readonly source: ReaderSource
  readonly preferences: ReaderPreferences
  readonly onPreferences: (preferences: ReaderPreferences) => void
}) {
  const document = useDocument(source)
  const { progress, canResume, resume } = useReadingProgress(
    analysis.analysis_id,
    document.isWhole
  )

  return (
    <>
      <NewerAnalysis analysis={analysis} />
      <div className="flex flex-wrap items-center gap-3">
        <ReaderSettings onChange={onPreferences} preferences={preferences} />
        <ReadStateControl initial={analysis.read_state} source={source} />
        <FavoriteControl initial={analysis.favorite} source={source} />
      </div>
      {document.isWhole ? (
        <div className="flex flex-wrap items-center gap-3 text-body text-muted-foreground">
          <p>Reading progress: {Math.round(progress * 100)}%</p>
          {canResume ? (
            <Button onClick={resume} variant="outline">
              Resume
            </Button>
          ) : null}
        </div>
      ) : null}
      <ProvenanceSection analysis={analysis} />
      <div className="grid gap-6 md:grid-cols-2">
        <TagsSection analysis={analysis} />
        <CollectSection analysisId={analysis.analysis_id} />
      </div>
      <AnalysisSection analysis={analysis} blocks={document.blocks} />
      <DocumentSection document={document} preferences={preferences} />
      <ItemActions analysis={analysis} />
    </>
  )
}
