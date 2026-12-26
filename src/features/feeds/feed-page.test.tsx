import { act, fireEvent, screen, waitFor, within } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import {
  active,
  choosing,
  feeds,
  pending,
  renderFeed,
} from "@/test/feed-fixtures"
import { failing } from "@/test/library-fixtures"

const changes = (calls: GatewayRequest[]) =>
  calls.filter(({ method }) => method === "PATCH").map(({ body }) => body)
const press = async (name: string) =>
  fireEvent.click(await screen.findByRole("button", { name }))

afterEach(() => vi.useRealTimers())

describe("one feed", () => {
  it("shows its state, its addresses and its times", async () => {
    renderFeed()
    expect(
      await screen.findByRole("heading", { level: 1, name: "Garden notes" })
    ).toBeVisible()
    expect(screen.getByText("The last read ended well.")).toBeVisible()
    expect(
      screen.getByText("4 of 10 saved today without a click.")
    ).toBeVisible()
    expect(screen.getByText(active.address)).toBeVisible()
    expect(
      screen.getByRole("link", { name: "https://example.org/" })
    ).toHaveAttribute("rel", "noreferrer noopener")
  })

  it("makes no link of another address than one of the web", async () => {
    renderFeed({ ...active, site_url: "javascript:alert(1)" })
    expect(await screen.findByText("javascript:alert(1)")).toBeVisible()
    expect(screen.queryByRole("link", { name: /javascript/ })).toBeNull()
  })

  it("says that there is no such feed", async () => {
    renderFeed(active, {
      [feeds.one(active)]: failing({ kind: "not-found", status: 404 }),
    })
    expect(
      await screen.findByRole("heading", { name: "No such feed" })
    ).toBeVisible()
  })

  it("can be read again after a failure", async () => {
    let fails = true
    renderFeed(active, {
      [feeds.one(active)]() {
        if (fails) throw { kind: "offline" }
        return active
      },
    })
    expect(await screen.findByText(/You are offline/)).toBeVisible()
    fails = false
    await press("Try again")
    expect(await screen.findByText("The last read ended well.")).toBeVisible()
  })

  it("follows the first read until it ends, without a new loading state", async () => {
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout"],
      shouldAdvanceTime: true,
    })
    let feed = pending
    renderFeed(pending, { [feeds.one(pending)]: () => feed })
    expect(await screen.findByText("Waiting for the first read.")).toBeVisible()
    feed = { ...pending, state: "paused", paused_reason: "no_feed" }
    await act(() => vi.advanceTimersByTimeAsync(5000))
    expect(await screen.findByText(/^Stopped: there is no feed/)).toBeVisible()
  })
})

describe("a pause", () => {
  it("is set and ended by the same control", async () => {
    const calls = renderFeed(active, {
      [feeds.change(active)]: ({ body }) =>
        (body as { paused: boolean }).paused
          ? { ...active, state: "paused", paused_reason: "user" }
          : active,
    })
    await press("Pause the feed")
    expect(await screen.findByText("Paused by you.")).toBeVisible()
    await press("Read the feed again")
    expect(await screen.findByText("The last read ended well.")).toBeVisible()
    expect(changes(calls)).toEqual([{ paused: true }, { paused: false }])
  })

  it.each([
    [{ kind: "offline" }, /not known whether the feed changed/],
    [{ kind: "not-found", status: 404 }, /It is not there any more/],
  ])("claims nothing after a failure: %#", async (failure, words) => {
    renderFeed(active, { [feeds.change(active)]: failing(failure) })
    await press("Pause the feed")
    expect(await screen.findByRole("alert")).toHaveTextContent(words)
    expect(screen.getByText("The last read ended well.")).toBeVisible()
  })
})

describe("a site with several feeds", () => {
  it("shows each with its title, its format and its address", async () => {
    renderFeed(choosing)
    const group = within(
      await screen.findByRole("group", { name: "Which feed do you want?" })
    )
    const [first, second] = group.getAllByRole("radio")
    expect(first).toHaveAccessibleName(
      "All articles RSS https://example.com/all.xml"
    )
    expect(second).toHaveAccessibleName(
      "Feed without a title https://example.com/talk.xml"
    )
    expect(screen.queryByRole("button", { name: "Pause the feed" })).toBeNull()
  })

  it("takes one, and puts the focus on what follows", async () => {
    const calls = renderFeed(choosing, {
      [feeds.change(choosing)]: () => ({ ...pending, ...{ candidates: [] } }),
    })
    fireEvent.click(await screen.findByRole("radio", { name: /All articles/ }))
    await press("Follow this feed")
    const state = await screen.findByText("Waiting for the first read.")
    expect(changes(calls)).toEqual([
      { feed_url: "https://example.com/all.xml" },
    ])
    await waitFor(() => expect(state.closest("[tabindex='-1']")).toHaveFocus())
  })

  it("sends nothing without a choice", async () => {
    const calls = renderFeed(choosing)
    await press("Follow this feed")
    expect(changes(calls)).toEqual([])
  })

  it("can look at the address again", async () => {
    const calls = renderFeed(choosing, {
      [feeds.change(choosing)]: () => pending,
    })
    await press("Look at the address again")
    expect(await screen.findByText("Waiting for the first read.")).toBeVisible()
    expect(changes(calls)).toEqual([{ paused: false }])
  })
})
