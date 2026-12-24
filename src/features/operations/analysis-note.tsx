import { isTerminal, type OperationSnapshot } from "./operation-state"

const names = (operation: OperationSnapshot, kind: string) =>
  operation.results?.some(({ result_kind }) => result_kind === kind) ?? false

function noteOf(operation: OperationSnapshot): string | null {
  if (!isTerminal(operation.status))
    // The extractor sends this stage together with the saved document.
    return operation.stage === "analysis"
      ? "The document is saved. Its analysis still runs."
      : null
  if (
    // An event of the stream ends the operation before its results are read.
    operation.terminated_at == null ||
    names(operation, "knowledge.analysis") ||
    !names(operation, "content.document")
  )
    return null
  return operation.warnings?.some(
    ({ code }) => code === "knowledge.analysis.deferred"
  )
    ? "The document is saved, and your archive shows it after the analysis."
    : "The document is saved, but it has no analysis, so your archive does not show it."
}

/** What a capture has while its analysis runs, waits or is missing. */
export function AnalysisNote({
  operation,
}: {
  readonly operation: OperationSnapshot
}) {
  const note = noteOf(operation)
  return note === null ? null : <p className="text-body">{note}</p>
}
