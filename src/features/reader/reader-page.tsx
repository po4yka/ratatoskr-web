import { useEffect, useMemo, useState } from "react"
import { useParams } from "react-router"
import { useGateway } from "@/api/gateway/context"
import type { ApiError } from "@/api/gateway/errors"
import { Button } from "@/components/ui/button"
import { describeLibraryFailure } from "@/lib/library-failure"
import {
  readReaderPreferences,
  writeReaderPreferences,
} from "./reader-preferences"
import {
  readerSource,
  type LibraryAnalysis,
  type ReaderSource,
} from "./reader-source"
import { ReaderView } from "./reader-view"

type Load =
  | { readonly kind: "ready"; readonly analysis: LibraryAnalysis }
  | { readonly kind: "missing" }
  | { readonly kind: "failed"; readonly text: string }

const FAILED = "The document could not load."

/** The server refuses an id that is not one with `400`, an unknown one with `404`. */
function loadOf(failure: unknown): Load {
  const { kind } = (failure ?? {}) as Partial<ApiError>
  return kind === "not-found" || kind === "invalid"
    ? { kind: "missing" }
    : { kind: "failed", text: describeLibraryFailure(failure, FAILED) }
}

function useAnalysis(source: ReaderSource) {
  const [load, setLoad] = useState<Load | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const request = new AbortController()
    const settle = (next: Load) => {
      if (!request.signal.aborted) setLoad(next)
    }
    source.analysis(request.signal).then(
      (analysis) =>
        settle(
          analysis === undefined
            ? { kind: "failed", text: FAILED }
            : { kind: "ready", analysis }
        ),
      (failure: unknown) => settle(loadOf(failure))
    )
    return () => request.abort()
  }, [source, attempt])

  return {
    load,
    retry() {
      setLoad(null)
      setAttempt((current) => current + 1)
    },
  }
}

function headingOf(load: Load | null): string {
  if (load?.kind === "missing") return "No such document"
  if (load?.kind !== "ready") return "Document"
  return load.analysis.title?.trim() || "Document without a title"
}

function Reader({ analysisId }: { readonly analysisId: string }) {
  const gateway = useGateway()
  const source = useMemo(
    () => readerSource(gateway, analysisId),
    [gateway, analysisId]
  )
  const { load, retry } = useAnalysis(source)
  const [preferences, setPreferences] = useState(readReaderPreferences)
  useEffect(() => writeReaderPreferences(preferences), [preferences])

  return (
    <section
      className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6"
      data-reader-theme={preferences.theme}
    >
      {/* One heading for all states: it has the focus since the navigation. */}
      <h1 className="text-heading font-semibold break-words">
        {headingOf(load)}
      </h1>
      {load === null ? <p role="status">Loading the document</p> : null}
      {load?.kind === "missing" ? (
        <p className="text-body">
          Your archive has no document at this address. It can be deleted, or it
          belongs to another user.
        </p>
      ) : null}
      {load?.kind === "failed" ? (
        <div className="flex flex-col items-start gap-4">
          <p className="text-body text-destructive" role="alert">
            {load.text}
          </p>
          <Button onClick={retry} variant="outline">
            Try again
          </Button>
        </div>
      ) : null}
      {load?.kind === "ready" ? (
        <ReaderView
          analysis={load.analysis}
          onPreferences={setPreferences}
          preferences={preferences}
          source={source}
        />
      ) : null}
    </section>
  )
}

/** `/documents/<analysis id>`: one analysis and the text that it was made from. */
export default function ReaderPage() {
  const { documentId = "" } = useParams()
  // Nothing of one document may stay for the next one.
  return <Reader analysisId={documentId} key={documentId} />
}
