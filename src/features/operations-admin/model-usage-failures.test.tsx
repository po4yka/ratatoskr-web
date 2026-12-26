import { fireEvent, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { openModelUsage as open, usage } from "@/test/model-usage-fixtures"
import { forbidden, offline, renderOwnerView } from "@/test/owner-view-harness"

describe("the cost of the models without an answer", () => {
  it("says that it loads", async () => {
    open(() => new Promise(() => {}))
    expect(await screen.findByText(/loading the costs/i)).toHaveAttribute(
      "role",
      "status"
    )
  })

  it("offers a retry after a 503, and never an empty report", async () => {
    let fails = true
    open(() =>
      fails
        ? Promise.reject({ kind: "terminal", status: 503 })
        : Promise.resolve(usage)
    )
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "could not be read"
    )
    expect(screen.queryByText(/No paid/)).toBeNull()
    fails = false
    fireEvent.click(screen.getByRole("button", { name: "Retry" }))
    expect(await screen.findByRole("table")).toBeVisible()
  })

  it("tells offline and forbidden apart", async () => {
    const view = open(() => Promise.reject(offline))
    expect(await screen.findByRole("alert")).toHaveTextContent(/offline/i)
    view.unmount()
    open(() => Promise.reject(forbidden))
    expect(
      await screen.findByRole("heading", { name: "Owner access is required" })
    ).toBeVisible()
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull()
  })

  it("is not there without its capability", async () => {
    const { requests } = renderOwnerView({
      path: "/ops/model-usage",
      response: usage,
    })
    expect(
      await screen.findByText("Not available in this deployment")
    ).toBeVisible()
    expect(screen.queryByRole("link", { name: "Model costs" })).toBeNull()
    expect(requests.some((path) => path.includes("model-usage"))).toBe(false)
  })
})
