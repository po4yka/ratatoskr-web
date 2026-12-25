import { fireEvent, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import {
  active,
  digests,
  inactive,
  renderDigests,
  type Subscription,
} from "@/test/digest-fixtures"

describe("what Telegram says about a channel", () => {
  const seen = "2026-12-24T06:00:10Z"
  it.each<[Subscription["read_state"], RegExp]>([
    ["not_read_yet", /^No digest has asked Telegram for it yet\.$/],
    ["available", /^Telegram knows it, as of /],
    ["not_found", /^Telegram knows no public channel with this name, as of /],
    ["unavailable", /^Telegram has not answered about it yet, last tried /],
  ])("shows %s", async (read_state, text) => {
    const read_state_at = read_state === "not_read_yet" ? undefined : seen
    renderDigests({
      [digests.subscriptions]: () => ({
        subscriptions: [{ ...active, read_state, read_state_at }],
      }),
    })
    const row = (await screen.findByText("@garden_notes")).closest("li")!
    const words = within(row).getByText(
      (_, node) => node?.tagName === "P" && text.test(node.textContent)
    )
    if (read_state_at !== undefined)
      expect(words.querySelector("time")).toHaveAttribute("datetime", seen)
  })

  it("shows a state that it does not know as it is", async () => {
    renderDigests({
      [digests.subscriptions]: () => ({
        subscriptions: [{ ...active, read_state: "under_review" }],
      }),
    })
    expect(await screen.findByText(/under review/)).toBeVisible()
  })
})

describe("a long list of channels", () => {
  const paged = ({ query }: GatewayRequest) =>
    query?.cursor === undefined
      ? { subscriptions: [inactive], next_cursor: "page-2" }
      : { subscriptions: [active] }

  it("goes on with the cursor of the page before", async () => {
    const calls = renderDigests({
      [digests.subscriptions]: paged,
    })
    fireEvent.click(await screen.findByRole("button", { name: "Load more" }))
    expect(await screen.findByText("@garden_notes")).toBeVisible()
    expect(screen.getByText("@old_news")).toBeVisible()
    expect(calls.at(-1)?.query).toEqual({ page_size: "100", cursor: "page-2" })
  })

  it("offers a digest while a channel that is on can be on the next page", async () => {
    renderDigests({
      [digests.subscriptions]: paged,
    })
    expect(
      await screen.findByRole("button", { name: "Make a digest" })
    ).toBeVisible()
  })
})
