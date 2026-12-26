import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  call,
  day,
  limit,
  openModelUsage as open,
  usage,
} from "@/test/model-usage-fixtures"

const factOf = (card: HTMLElement, name: string) =>
  within(card).getByText(name).nextElementSibling

describe("the cost of the models", () => {
  it("says that the money is an estimate and that the days are in UTC", async () => {
    open()
    expect(
      await screen.findByRole("heading", { level: 1, name: "Model costs" })
    ).toBeVisible()
    expect(
      screen.getByText(/an estimate from the configured prices/)
    ).toHaveTextContent(/not a bill.*in UTC/)
  })

  it("shows the use of each limit, when it starts again and what waits", async () => {
    open()
    const card = await screen.findByRole("region", { name: "New work" })
    expect(factOf(card, "Money today")).toHaveTextContent("$0.0123 of $0.50")
    expect(factOf(card, "Tokens today")).toHaveTextContent("12,000 of 200,000")
    expect(factOf(card, "Money this month")).toHaveTextContent(
      "$1.25 of $10.00"
    )
    expect(factOf(card, "Tokens this month")).toHaveTextContent(
      "4,000,000 of 4,000,000. The limit is reached."
    )
    expect(
      factOf(card, "The next day begins")?.querySelector("time")
    ).toHaveAttribute("datetime", day.ends_at)
    expect(factOf(card, "Waits for the limit")).toHaveTextContent("3")
    expect(factOf(card, "Model")).toHaveTextContent(
      "example/model-1, example-provider"
    )
  })

  it("says that analyses without vectors wait for any reason", async () => {
    open({ ...usage, limits: [{ ...limit, limit: "embeddings", waiting: 2 }] })
    const card = await screen.findByRole("region", {
      name: "Vectors for the search",
    })
    expect(factOf(card, "Analyses without vectors")).toHaveTextContent("2")
  })

  it("shows an unknown limit and an unknown purpose by their own names", async () => {
    open({
      ...usage,
      limits: [{ ...limit, limit: "night_work", purposes: ["dreaming_v2"] }],
      days: [{ ...call, purpose: "dreaming_v2" }],
    })
    const card = await screen.findByRole("region", { name: "night_work" })
    expect(factOf(card, "Used by")).toHaveTextContent("dreaming_v2")
    expect(screen.getByRole("cell", { name: "dreaming_v2" })).toBeVisible()
  })

  it("has a table by day with a total, the newest day first", async () => {
    open()
    const table = within(
      await screen.findByRole("table", { name: /Calls by day/ })
    )
    expect(
      table.getAllByRole("columnheader").map(({ textContent }) => textContent)
    ).toEqual([
      "Day",
      "Purpose",
      "Model",
      "Calls",
      "Tokens in",
      "Tokens out",
      "Cost",
    ])
    const [, first, second, total] = table.getAllByRole("row")
    expect(first).toHaveTextContent("2026-12-26")
    expect(first).toHaveTextContent("under $0.0001")
    expect(second).toHaveTextContent("2026-12-25")
    expect(second).toHaveTextContent("$1.00")
    expect(total).toHaveTextContent(/^Total.*18,000.*\$1\.00/)
    // The table scrolls on a narrow screen, so the keyboard has to reach it.
    expect(
      screen.getByRole("region", { name: "Calls by day" })
    ).toHaveAttribute("tabindex", "0")
  })

  it("lines up the digits of the costs under one dollar", async () => {
    open({ ...usage, days: [{ ...call, cost_micro_usd: 214_000 }] })
    // The row and the total.
    expect(
      await screen.findAllByRole("cell", { name: "$0.2140" })
    ).toHaveLength(2)
  })

  it("says that no paid model is configured, and shows no zeros", async () => {
    open({ ...usage, limits: [], days: [], recorded_since: null })
    expect(await screen.findByText(/No paid model is configured/)).toBeVisible()
    expect(screen.getByText(/No paid call was ever recorded/)).toBeVisible()
    expect(screen.queryByRole("table")).toBeNull()
    expect(screen.queryByText(/\$/)).toBeNull()
  })

  it("still shows the calls from a time with a paid model", async () => {
    open({ ...usage, limits: [] })
    expect(await screen.findByRole("table")).toBeVisible()
    expect(screen.getByText(/No paid model is configured/)).toBeVisible()
  })

  it("divides a time without calls from no record at all", async () => {
    open({ ...usage, days: [] })
    expect(
      await screen.findByText(/No paid call was recorded in this time/)
    ).toHaveTextContent("2026-10-01")
  })

  it("asks for the days that the user chose, and keeps them in the address", async () => {
    const { requests } = open()
    fireEvent.change(await screen.findByLabelText("Days in the table"), {
      target: { value: "92" },
    })
    await waitFor(() =>
      expect(requests).toContain("/v1/admin/model-usage?days=92")
    )
    expect(requests).toContain("/v1/admin/model-usage?days=31")
    expect(window.location.search).toBe("?days=92")
  })

  it.each(["0", "93", "abc"])("does not ask for %j days", async (days) => {
    const { requests } = open(usage, `?days=${days}`)
    await screen.findByRole("table")
    expect(requests).toContain("/v1/admin/model-usage?days=31")
  })
})
