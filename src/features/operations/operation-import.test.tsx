import { fireEvent, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { renderLibrary } from "@/test/library-fixtures"

const ID = "018f0000-0000-7000-8000-00000000e001"
const open = (search: string, changes: object = {}) =>
  renderLibrary(`/operations/${ID}${search}`, {
    [`GET /v1/operations/${ID}`]: () => ({
      operation_id: ID,
      kind: "social_export.import",
      status: "succeeded",
      retryable: false,
      cancellable: false,
      accepted_at: "2026-12-25T00:00:00Z",
      status_changed_at: "2026-12-25T00:00:00Z",
      ...changes,
    }),
  })

describe("the operation of an import", () => {
  it.each(["", "?provider=elsewhere"])(
    "gives no way to an unknown provider: %j",
    async (search) => {
      open(search)
      expect(await screen.findByText(/the import has ended/i)).toBeVisible()
      expect(
        screen.queryByRole("link", { name: /data exports of/i })
      ).toBeNull()
    }
  )

  it("asks about the import and not about a capture before a stop", async () => {
    open("?provider=threads", { status: "accepted", cancellable: true })
    fireEvent.click(await screen.findByRole("button", { name: "Stop…" }))
    const question = await screen.findByRole("alertdialog")
    expect(question).toHaveTextContent("Stop this import?")
    expect(question).not.toHaveTextContent(/capture/i)
  })
})
