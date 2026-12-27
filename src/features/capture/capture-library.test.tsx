import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { describe, expect, it } from "vitest"
import { GatewayProvider } from "@/api/gateway/context"
import type { Gateway, GatewayRequest } from "@/api/gateway/client"
import { CapabilitiesProvider } from "@/capabilities/capabilities-context"
import CapturePage from "./capture-page"

function renderLibrary(run: (request: GatewayRequest) => Promise<unknown>) {
  const gateway: Gateway = { request: run as Gateway["request"] }
  return render(
    <MemoryRouter>
      <GatewayProvider gateway={gateway}>
        <CapabilitiesProvider gateway={gateway}>
          <CapturePage />
        </CapabilitiesProvider>
      </GatewayProvider>
    </MemoryRouter>
  )
}

function captureList(request: GatewayRequest) {
  expect(request).toMatchObject({
    path: "/v1/operations",
    query: { kind: "content.capture.submit", limit: 20 },
  })
  return {
    next_cursor: null,
    operations: [
      {
        accepted_at: "2026-08-27T00:00:00Z",
        cancellable: true,
        correlation_id: "operation:recent",
        kind: "content.capture.submit",
        operation_id: "operation-recent",
        retryable: false,
        stage: "extracting",
        status: "running",
        status_changed_at: "2026-08-27T00:00:00Z",
      },
    ],
  }
}

describe("capture library", () => {
  it("says which capture lost its item", async () => {
    renderLibrary(async (request) => {
      if (request.path === "/v1/capabilities")
        return { capabilities: ["content.submit"], services: [] }
      const page = captureList(request)
      return {
        ...page,
        operations: page.operations.map((operation) => ({
          ...operation,
          status: "succeeded",
          item_removed: true,
        })),
      }
    })
    expect(
      await screen.findByText("succeeded · deleted from the library")
    ).toBeVisible()
  })

  it("renders one bounded page of recent captures", async () => {
    renderLibrary(async (request) =>
      request.path === "/v1/capabilities"
        ? { capabilities: ["content.submit"], services: [] }
        : captureList(request)
    )

    expect(
      await screen.findByRole("link", { name: "extracting" })
    ).toHaveAttribute("href", "/operations/operation-recent")
  })

  it("offers no control that changes only the view", async () => {
    renderLibrary(async (request) =>
      request.path === "/v1/capabilities"
        ? { capabilities: ["content.submit"], services: [] }
        : captureList(request)
    )

    await screen.findByRole("link", { name: "extracting" })
    expect(
      screen.queryByRole("button", { name: /read|favorite/i })
    ).not.toBeInTheDocument()
  })
})
