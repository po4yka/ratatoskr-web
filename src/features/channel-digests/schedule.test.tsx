import { fireEvent, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import { dailySchedule, digests, renderDigests } from "@/test/digest-fixtures"
import { failing, type Answers } from "@/test/library-fixtures"

const owner = (answers: Answers) =>
  renderDigests({
    "GET /v1/capabilities": () => ({
      capabilities: ["channel_digests.manage", "platform.schedules.inspect"],
      services: [],
    }),
    ...answers,
  })
const card = async () =>
  within(await screen.findByRole("region", { name: "Daily digest" }))
const reads = (calls: GatewayRequest[]) =>
  calls.filter(({ path }) => path === "/v1/admin/schedules")

describe("the daily digest", () => {
  it("shows when the next one comes", async () => {
    owner({ [digests.schedules]: () => ({ items: [dailySchedule] }) })
    const text = await (await card()).findByText(/^The next one comes/)
    expect(text.querySelector("time")).toHaveAttribute(
      "datetime",
      "2026-12-26T06:00:00Z"
    )
  })

  it("finds the schedule on a later page", async () => {
    const other = { ...dailySchedule, name: "weekly", service_name: "github" }
    const calls = owner({
      [digests.schedules]: ({ query }) =>
        query?.cursor === undefined
          ? { items: [other], next_cursor: "page-2" }
          : { items: [dailySchedule] },
    })
    expect(await (await card()).findByText(/^The next one comes/)).toBeVisible()
    expect(reads(calls).map(({ query }) => query?.cursor)).toEqual([
      undefined,
      "page-2",
    ])
  })

  it("does not promise one while the schedule is off", async () => {
    owner({
      [digests.schedules]: () => ({
        items: [{ ...dailySchedule, enabled: false }],
      }),
    })
    expect(
      await (await card()).findByText("The schedule is switched off.")
    ).toBeVisible()
  })

  it("says that none is scheduled", async () => {
    owner({ [digests.schedules]: () => ({ items: [] }) })
    expect(
      await (await card()).findByText("No daily digest is scheduled.")
    ).toBeVisible()
  })

  it("does not take a failed read for none", async () => {
    let answer: () => unknown = failing({ kind: "forbidden", status: 403 })
    owner({ [digests.schedules]: () => answer() })
    const section = await card()
    expect(await section.findByRole("alert")).toHaveTextContent(
      "The schedule could not load."
    )
    expect(section.queryByText("No daily digest is scheduled.")).toBeNull()
    answer = () => ({ items: [dailySchedule] })
    fireEvent.click(section.getByRole("button", { name: "Try again" }))
    expect(await section.findByText(/^The next one comes/)).toBeVisible()
  })

  it("is neither read nor shown without the right to see schedules", async () => {
    const calls = renderDigests()
    expect(await screen.findByRole("list", { name: "Digests" })).toBeVisible()
    expect(screen.queryByRole("region", { name: "Daily digest" })).toBeNull()
    expect(reads(calls)).toHaveLength(0)
  })
})
