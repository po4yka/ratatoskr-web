import { useCallback } from "react"
import { Link } from "react-router"
import { useGateway } from "@/api/gateway/context"
import type { EnvelopeDetail } from "@/api/gateway/errors"
import type { components } from "@/api/generated/schema"
import { useCapabilities } from "@/capabilities/capabilities-context"
import { evaluateGate } from "@/capabilities/gating"
import { Problem } from "@/components/problem"
import { When } from "@/features/sessions/site-session-group"
import { describeLibraryFailure } from "@/lib/library-failure"
import { isNotFound } from "@/lib/request-failure"
import { useList } from "@/lib/use-list"
import { SourceReturn } from "./source-return"

type Analysis = components["schemas"]["LibrarySourceAnalysis"]

/** What an id names, in the words of the library. */
export type SourceFamily =
  | "repository"
  | "ai_archive_conversation"
  | "ai_archive_project"
  | "social"
  | "note"

interface Source {
  readonly family: SourceFamily
  readonly sourceId: string
}

const isRemoved = (failure: unknown) =>
  (failure as EnvelopeDetail | null)?.code === "platform.library.source_removed"

function useSourceAnalysis({ family, sourceId }: Source) {
  const gateway = useGateway()
  return useList(
    useCallback(
      async (signal: AbortSignal) => {
        const analysis = await gateway.request<Analysis>({
          path: `/v1/library/sources/${family}/${encodeURIComponent(sourceId)}/analysis`,
          signal,
        })
        if (analysis === undefined) throw new Error("The answer was empty.")
        return analysis
      },
      [gateway, family, sourceId]
    )
  )
}

function Lookup(source: Source) {
  const { value, failure, hasFailed, pending, refresh } =
    useSourceAnalysis(source)
  if (pending) return <p role="status">Looking for the analysis</p>
  if (isRemoved(failure)) return <SourceReturn {...source} />
  if (isNotFound(failure))
    return (
      <p className="text-body">The library has no analysis of this source.</p>
    )
  if (hasFailed || value === null)
    return (
      <Problem onRetry={refresh}>
        {describeLibraryFailure(failure, "The analysis could not be found.")}
      </Problem>
    )
  return (
    <p className="text-body">
      <Link
        className="inline-flex min-h-7 items-center underline underline-offset-4"
        to={`/documents/${encodeURIComponent(value.analysis_id)}`}
      >
        Open the analysis
      </Link>{" "}
      of <When none="an unknown time" value={value.analyzed_at} />
    </p>
  )
}

/** The way from a record of a source to its analysis in the library. */
export function SourceAnalysis(source: Source) {
  const gate = evaluateGate({ requires: "library.search" }, useCapabilities())
  return gate.state === "available" ? (
    <Lookup {...source} />
  ) : (
    <p className="text-body text-muted-foreground">
      The library is not available in your deployment at the moment.
    </p>
  )
}
