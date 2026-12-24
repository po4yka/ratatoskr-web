import { act, cleanup, render, screen } from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Gateway } from "@/api/gateway/client"
import { GatewayProvider } from "@/api/gateway/context"
import OperationPage from "./operation-page"

const limited = {
  kind: "terminal",
  status: 429,
  retryable: true,
  retryAfterSeconds: 60,
}
const running = {
  operation_id: "operation-1",
  status: "running",
  cancellable: false,
  status_changed_at: "2026-08-27T00:00:00Z",
}

const show = (gateway: Gateway) =>
  render(
    <MemoryRouter initialEntries={["/operations/operation-1"]}>
      <GatewayProvider gateway={gateway}>
        <Routes>
          <Route path="/operations/:operationId" element={<OperationPage />} />
        </Routes>
      </GatewayProvider>
    </MemoryRouter>
  )
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

describe("polling an operation under a limit", () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it("reads again only after the wait of a refused read", async () => {
    const read = vi
      .fn()
      .mockRejectedValueOnce(limited)
      .mockResolvedValue(running)
    show({ request: read as Gateway["request"] })

    await pass(59_000)
    expect(read).toHaveBeenCalledTimes(1)
    await pass(1_000)
    expect(read).toHaveBeenCalledTimes(2)
    expect(screen.getByText("running")).toBeInTheDocument()
  })

  it("reads again only after the wait of a refused stream", async () => {
    const read = vi.fn().mockResolvedValue(running)
    show({
      request: read as Gateway["request"],
      stream: () => Promise.reject(limited),
    })

    await pass(59_000)
    expect(read).toHaveBeenCalledTimes(1)
    await pass(1_000)
    expect(read).toHaveBeenCalledTimes(2)
  })
})
