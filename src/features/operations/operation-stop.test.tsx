import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router"
import { beforeEach, describe, expect, it } from "vitest"
import type { Gateway, GatewayRequest } from "@/api/gateway/client"
import { GatewayProvider } from "@/api/gateway/context"
import type { components } from "@/api/generated/schema"
import { failing } from "@/test/library-fixtures"
import OperationPage from "./operation-page"

type Operation = components["schemas"]["OperationView"]

const running: Operation = {
  accepted_at: "2026-08-27T00:00:00Z",
  cancellable: true,
  item_removed: false,
  correlation_id: "operation:1",
  kind: "content.capture.submit",
  operation_id: "operation-1",
  retryable: false,
  stage: "extraction",
  status: "running",
  status_changed_at: "2026-08-27T00:00:00Z",
}

/** The page of one operation, whose stream stays open and says nothing. */
function open(
  operation: Operation,
  {
    stop = () => operation,
    stream = async () => new ReadableStream(),
  }: { stop?: () => Operation; stream?: Gateway["stream"] } = {}
): GatewayRequest[] {
  const calls: GatewayRequest[] = []
  const gateway: Gateway = {
    request: (async (request) => {
      calls.push(request)
      return request.method === "POST" ? stop() : operation
    }) as Gateway["request"],
    stream,
  }
  render(
    <MemoryRouter initialEntries={["/operations/operation-1"]}>
      <GatewayProvider gateway={gateway}>
        <Routes>
          <Route path="/operations/:operationId" element={<OperationPage />} />
        </Routes>
      </GatewayProvider>
    </MemoryRouter>
  )
  return calls
}

const ask = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Stop…" }))
  expect(await screen.findByRole("alertdialog")).toHaveTextContent(
    /what is saved stays/i
  )
  fireEvent.click(screen.getByRole("button", { name: "Stop the capture" }))
}
const stops = (calls: GatewayRequest[]) =>
  calls.filter(({ method }) => method === "POST")

beforeEach(() => sessionStorage.clear())

describe("stopping an operation", () => {
  it("remembers the request when the user comes back", async () => {
    open(running)
    await ask()
    await screen.findByText(/you asked to stop it/i)
    cleanup()

    open(running)

    expect(
      await screen.findByText(/you asked to stop it.*still runs/i)
    ).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Stop…" })).toBeNull()
  })

  it("asks the server and claims no stop before the server reports it", async () => {
    const calls = open(running)

    await ask()

    expect(
      await screen.findByText(/you asked to stop it.*still runs/i)
    ).toBeInTheDocument()
    expect(stops(calls)).toEqual([
      expect.objectContaining({ path: "/v1/operations/operation-1/cancel" }),
    ])
    expect(screen.getByText(/^running/)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Stop…" })).toBeNull()
  })

  it("shows the end that came before the request", async () => {
    open(running, {
      stop: () => ({
        ...running,
        cancellable: false,
        stage: null,
        status: "cancelled",
        status_changed_at: "2026-08-27T00:01:00Z",
      }),
    })

    await ask()

    expect(await screen.findByText("cancelled")).toBeInTheDocument()
    expect(screen.queryByText(/still runs/i)).not.toBeInTheDocument()
  })

  it.each([
    [{ kind: "conflict", status: 409 }, /can no longer be stopped/i],
    [{ kind: "offline" }, /not known whether/i],
  ])("keeps the question open after %j", async (failure, message) => {
    open(running, { stop: failing(failure) })

    await ask()

    expect(await screen.findByRole("alert")).toHaveTextContent(message)
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible()
  })

  it("offers no stop where the server has none", async () => {
    open({ ...running, cancellable: false })

    expect(await screen.findByText(/^running/)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Stop…" })).toBeNull()
  })
})

describe("the analysis of a capture", () => {
  it("says that the document is saved while the analysis runs", async () => {
    open({ ...running, stage: "analysis" })

    expect(
      await screen.findByText(/document is saved.*analysis still runs/i)
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Stop…" })).toBeVisible()
  })

  it("waits for the results before it calls an analysis missing", async () => {
    const event = `event: progress\ndata: ${JSON.stringify({
      observed_at: "2026-08-27T00:01:00Z",
      status: "succeeded",
    })}\n\n`
    open(
      {
        ...running,
        results: [{ result_kind: "content.document", target: "document:a" }],
      },
      {
        stream: async () =>
          new ReadableStream({
            start: (controller) =>
              controller.enqueue(new TextEncoder().encode(event)),
          }),
      }
    )

    expect(await screen.findByText("succeeded")).toBeInTheDocument()
    expect(screen.queryByText(/has no analysis/i)).not.toBeInTheDocument()
  })

  it("says that a deferred analysis comes later", async () => {
    open({
      ...running,
      cancellable: false,
      results: [{ result_kind: "content.document", target: "document:a" }],
      status: "partially_succeeded",
      terminated_at: "2026-08-27T00:01:00Z",
      warnings: [
        { code: "knowledge.analysis.deferred", message: "It comes later." },
      ],
    })

    await waitFor(() =>
      expect(screen.getByText("It comes later.")).toBeInTheDocument()
    )
    expect(screen.getByText(/shows it after the analysis/i)).toBeInTheDocument()
    expect(screen.queryByText(/has no analysis/i)).not.toBeInTheDocument()
  })
})
