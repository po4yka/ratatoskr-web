import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"
import { ANALYSIS, renderLibrary } from "@/test/library-fixtures"

const OPERATION = "018f0000-0000-7000-8000-00000000e001"
const accepted = () => ({ operation_id: OPERATION, status: "accepted" })
const press = async (name: string) =>
  fireEvent.click(await screen.findByRole("button", { name }))

beforeEach(() => localStorage.clear())

describe("the operation of a capture", () => {
  const capture = (changes: object) =>
    renderLibrary(`/operations/${OPERATION}`, {
      [`GET /v1/operations/${OPERATION}`]: () => ({
        operation_id: OPERATION,
        kind: "content.capture.submit",
        status: "partially_succeeded",
        item_removed: false,
        retryable: false,
        cancellable: false,
        accepted_at: "2026-12-25T00:00:00Z",
        status_changed_at: "2026-12-25T00:00:00Z",
        terminated_at: "2026-12-25T00:00:01Z",
        results: [{ result_kind: "content.document", target: "document:a" }],
        ...changes,
      }),
      [`DELETE /v1/library/captures/${OPERATION}`]: accepted,
    })

  it("deletes what has no analysis", async () => {
    const calls = capture({})
    await press("Delete what is saved…")
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Delete the item",
      })
    )
    await waitFor(() =>
      expect(
        calls.find(({ method }) => method === "DELETE")?.headers?.[
          "Idempotency-Key"
        ]
      ).toBeTruthy()
    )
  })

  it("says that a post stays with its service, by the newest result", async () => {
    capture({
      results: [
        { result_kind: "content.document", target: "document:a" },
        { result_kind: "social.source", target: "social_source:b" },
      ],
    })
    await press("Delete what is saved…")
    const question = await screen.findByRole("alertdialog")
    expect(question).toHaveTextContent(/post stays with its service/i)
    expect(question).not.toHaveTextContent(/page or the file/i)
  })

  it.each([
    ["it runs", { status: "running", terminated_at: null }],
    ["it saved nothing", { status: "failed", results: [] }],
    ["it is an import", { kind: "ai_archive.import" }],
  ])("offers no deletion when %s", async (_, changes) => {
    capture(changes)
    await screen.findByRole("heading", { level: 1 })
    expect(
      await screen.findByText(/^(running|failed|partially_)/)
    ).toBeVisible()
    expect(screen.queryByRole("button", { name: /delete/i })).toBeNull()
  })

  it("does not open an analysis that is deleted", async () => {
    capture({
      status: "succeeded",
      item_removed: true,
      results: [
        { result_kind: "knowledge.analysis", target: `analysis:${ANALYSIS}` },
      ],
    })
    expect(
      await screen.findByText(/was deleted from the library/i)
    ).toBeVisible()
    expect(screen.queryByText(/the document is saved/i)).toBeNull()
    expect(screen.queryByRole("button", { name: /delete/i })).toBeNull()
  })
})
