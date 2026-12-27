import { screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { components } from "@/api/generated/schema"
import { OPERATION } from "@/test/feed-fixtures"
import { renderLibrary } from "@/test/library-fixtures"

type Schemas = components["schemas"]

const operation: Schemas["OperationSummary"] = {
  operation_id: OPERATION,
  kind: "content.capture.submit",
  status: "running",
  stage: "extraction",
  correlation_id: `operation:${OPERATION}`,
  retryable: false,
  cancellable: false,
  item_removed: false,
  accepted_at: "2026-12-26T09:00:00Z",
  status_changed_at: "2026-12-26T09:00:00Z",
}

describe("the origin of an operation", () => {
  it.each([
    ["feed", 1],
    [null, 0],
  ] as const)("is on its page when it is %s", async (origin, count) => {
    renderLibrary(`/operations/${OPERATION}`, {
      [`GET /v1/operations/${OPERATION}`]: () => ({ ...operation, origin }),
    })
    await screen.findByRole("heading", { name: "Capture operation" })
    expect(screen.queryAllByText("From an entry of a feed.")).toHaveLength(
      count
    )
  })

  it("is in the recent captures", async () => {
    renderLibrary("/capture", {
      "GET /v1/capabilities": () => ({
        capabilities: ["content.submit"],
        services: [],
      }),
      "GET /v1/operations": () => ({
        operations: [
          { ...operation, origin: "feed" },
          { ...operation, operation_id: "2", origin: null },
        ],
      }),
    })
    expect(await screen.findByText("running · from a feed")).toBeVisible()
    expect(screen.getByText("running")).toBeVisible()
  })
})
