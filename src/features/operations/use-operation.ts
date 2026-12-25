import { useCallback, useEffect, useState } from "react"
import { useGateway } from "@/api/gateway/context"
import type { HttpApiError } from "@/api/gateway/errors"
import {
  applyProgress,
  applySnapshot,
  isTerminal,
  type OperationSnapshot,
  type TrackedOperation,
} from "./operation-state"
import { consumeProgress } from "./operation-stream"

const pollIntervalMs = 3000

/** The wait that a refusal asks for, at least `shortest`. */
function waitAfter(failure: unknown, shortest: number): number {
  const { retryAfterSeconds = 0 } = (failure ?? {}) as Partial<HttpApiError>
  return Math.max(shortest, retryAfterSeconds * 1000)
}

/** One operation until it ends: its event stream, and reads when that fails. */
export function useOperation(operationId: string | null) {
  const gateway = useGateway()
  const [tracked, setTracked] = useState<TrackedOperation | null>(null)
  const [mode, setMode] = useState<"stream" | "polling">("stream")
  const [error, setError] = useState(false)

  useEffect(() => {
    if (operationId === null) return undefined
    let alive = true
    let timer: number | undefined
    const read = async (repeat: boolean): Promise<OperationSnapshot | null> => {
      try {
        const value = await gateway.request<OperationSnapshot>({
          path: `/v1/operations/${operationId}`,
        })
        if (!alive || value === undefined) return null
        setTracked((current) => applySnapshot(current, value))
        if (repeat && !isTerminal(value.status))
          timer = window.setTimeout(() => void read(true), pollIntervalMs)
        return value
      } catch (failure) {
        if (alive) {
          setError(true)
          setMode("polling")
          timer = window.setTimeout(
            () => void read(true),
            waitAfter(failure, pollIntervalMs)
          )
        }
        return null
      }
    }
    const stream = gateway.stream
    void (async () => {
      const initial = await read(false)
      if (!alive || initial === null || isTerminal(initial.status)) return
      if (stream === undefined) {
        setMode("polling")
        timer = window.setTimeout(() => void read(true), pollIntervalMs)
        return
      }
      try {
        const body = await stream({
          path: `/v1/operations/${operationId}/events`,
        })
        await consumeProgress(body, (event) => {
          if (alive)
            setTracked((current) => applyProgress(current, event.snapshot))
        })
        if (alive) void read(true)
      } catch (failure) {
        if (alive) {
          setMode("polling")
          timer = window.setTimeout(
            () => void read(true),
            waitAfter(failure, 0)
          )
        }
      }
    })()
    return () => {
      alive = false
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [gateway, operationId])

  /** A state that another request answered with. */
  const accept = useCallback(
    (answer: OperationSnapshot) =>
      setTracked((current) => applySnapshot(current, answer)),
    []
  )
  return {
    snapshot: tracked?.snapshot ?? null,
    isPolling: mode === "polling",
    hasFailed: error,
    accept,
  }
}
