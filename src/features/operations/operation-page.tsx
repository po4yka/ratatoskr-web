/* eslint-disable complexity -- one place for what an operation can show. */
import { useEffect } from "react"
import { useNavigate, useParams } from "react-router"
import { useGateway } from "@/api/gateway/context"
import { Button } from "@/components/ui/button"
import {
  captureUrlFor,
  rememberCapture,
} from "@/features/capture/capture-intent"
import { AnalysisNote } from "./analysis-note"
import { DigestNote } from "./digest-note"
import { ImportNote } from "./import-note"
import { ItemNote } from "./item-note"
import { isTerminal } from "./operation-state"
import { workOf } from "./operation-work"
import { StopOperation } from "./stop-operation"
import { useOperation } from "./use-operation"

export default function OperationPage() {
  const gateway = useGateway()
  const navigate = useNavigate()
  const { operationId } = useParams()
  const { snapshot, isPolling, hasFailed, accept } = useOperation(
    operationId ?? null
  )

  // The reader shows an analysis. The id of the document opens nothing.
  const analysis = snapshot?.results?.find(
    (result) => result.result_kind === "knowledge.analysis"
  )
  const readerPath =
    snapshot !== null &&
    !snapshot.item_removed &&
    isTerminal(snapshot.status) &&
    analysis !== undefined
      ? `/documents/${analysis.target.replace(/^analysis:/, "")}`
      : null
  const autoReaderPath = snapshot?.status === "succeeded" ? readerPath : null
  const retryUrl = operationId ? captureUrlFor(operationId) : null

  useEffect(() => {
    if (autoReaderPath !== null) navigate(autoReaderPath)
  }, [autoReaderPath, navigate])

  if (!operationId) return <Outcome title="Operation is unavailable" />
  if (snapshot === null) return <Outcome title="Loading operation" />

  async function retryCapture() {
    if (retryUrl === null) return
    const accepted = await gateway.request<{ operation_id: string }>({
      path: "/v1/captures",
      method: "POST",
      body: { url: retryUrl },
      headers: { "Idempotency-Key": crypto.randomUUID() },
    })
    if (accepted !== undefined) {
      rememberCapture(accepted.operation_id, retryUrl)
      navigate(`/operations/${accepted.operation_id}`)
    }
  }
  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 sm:p-6">
      <header>
        <h1 className="text-heading font-semibold">{workOf(snapshot).title}</h1>
        <p className="mt-2 text-body text-muted-foreground">
          {snapshot.status}
          {snapshot.stage ? ` · ${snapshot.stage}` : ""}
          {snapshot.progress_percent == null
            ? ""
            : ` · ${snapshot.progress_percent}%`}
        </p>
        {snapshot.origin === "feed" ? (
          <p className="mt-2 text-body">From an entry of a feed.</p>
        ) : null}
        {isPolling ? (
          <p className="mt-2 text-caption text-muted-foreground" role="status">
            Live stream disconnected; recovering through polling.
          </p>
        ) : null}
      </header>
      {snapshot.warnings?.map((warning) => (
        <p
          className="rounded-lg border border-border p-3 text-body"
          key={warning.code}
        >
          {warning.message}
        </p>
      ))}
      {snapshot.errors?.map((failure) => (
        <p
          className="rounded-lg border border-destructive p-3 text-body"
          key={failure.code}
          role="alert"
        >
          {failure.message}
        </p>
      ))}
      {snapshot.item_removed ? null : <AnalysisNote operation={snapshot} />}
      <ImportNote operation={snapshot} />
      <DigestNote operation={snapshot} />
      <ItemNote operation={snapshot} />
      <StopOperation
        key={snapshot.operation_id}
        gateway={gateway}
        onAnswer={accept}
        operation={snapshot}
      />
      {snapshot.retryable &&
      isTerminal(snapshot.status) &&
      retryUrl !== null ? (
        <Button onClick={() => void retryCapture()} variant="outline">
          Retry capture
        </Button>
      ) : null}
      {snapshot.status === "partially_succeeded" && readerPath !== null ? (
        <Button onClick={() => navigate(readerPath)} variant="outline">
          Open resulting analysis
        </Button>
      ) : null}
      {hasFailed ? (
        <p className="text-caption text-muted-foreground">
          The latest answer will remain visible while recovery continues.
        </p>
      ) : null}
    </section>
  )
}

function Outcome({ title }: { title: string }) {
  return (
    <section
      className="rounded-xl border border-border bg-card p-5 shadow-subtle"
      role="status"
    >
      <h1 className="text-heading-sm font-semibold">{title}</h1>
    </section>
  )
}
