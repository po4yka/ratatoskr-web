import { act, fireEvent, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import {
  active,
  choosing,
  feeds,
  pageOf,
  pending,
  renderFeeds,
  type Feed,
} from "@/test/feed-fixtures"
import { failing } from "@/test/library-fixtures"

const rowOf = async (name: string) =>
  within((await screen.findByRole("link", { name })).closest("li")!)
const SECRET = /not-for-a-page/

afterEach(() => vi.useRealTimers())

describe("the feeds of the user", () => {
  it("leads to each feed, with its next read and the use of its bound", async () => {
    renderFeeds()
    const row = await rowOf("Garden notes")
    expect(row.getByRole("link")).toHaveAttribute(
      "href",
      `/feeds/${active.feed_id}`
    )
    expect(row.getByText("The last read ended well.")).toBeVisible()
    expect(row.getByText(/^Next read/).querySelector("time")).toHaveAttribute(
      "datetime",
      active.next_read_at
    )
    expect(row.getByText(/2 entries wait/)).toBeVisible()
    expect(row.getByText(/4 of 10 saved today without a click/)).toBeVisible()
  })

  it("names a feed without a title by its host, and shows no address", async () => {
    renderFeeds()
    const row = await rowOf("example.com")
    expect(row.getByText("Waiting for the first read.")).toBeVisible()
    expect(document.body.innerHTML).not.toMatch(SECRET)
  })

  it.each<[Partial<Feed>, string]>([
    [choosing, "The site has 2 feeds. Choose one."],
    [
      { state: "failing", last_error: "refused" },
      "The last read failed: the site refused the read.",
    ],
    [{ state: "paused", paused_reason: "user" }, "Paused by you."],
    [
      { state: "paused", paused_reason: "no_feed", last_error: "too_large" },
      "Stopped: there is no feed here that Ratatoskr can read. The feed is too large.",
    ],
    [
      { state: "paused", paused_reason: "gone" },
      "Stopped: the site says that the feed is gone for good.",
    ],
    [
      { state: "paused", paused_reason: "failing", last_error: "not_found" },
      "Stopped: every read failed for weeks. There is nothing at the address.",
    ],
    [
      { state: "paused", paused_reason: "duplicate" },
      "Stopped: you have the same feed through another address.",
    ],
  ])("says in words how a feed does: %#", async (changes, words) => {
    renderFeeds({
      [feeds.list]: () =>
        pageOf([{ ...active, next_read_at: null, ...changes }]),
    })
    expect(await screen.findByText(words)).toBeVisible()
  })

  it("shows a state that it does not know as it is", async () => {
    renderFeeds({
      [feeds.list]: () => ({
        ...pageOf([]),
        items: [{ ...active, state: "under_review" }],
      }),
    })
    expect(await screen.findByText("under review")).toBeVisible()
  })

  it("shows how much of the bound of the day is used", async () => {
    renderFeeds()
    expect(
      await screen.findByText(/^3 of 20 entries were saved today/)
    ).toBeVisible()
  })

  it("says when nothing is saved without a click", async () => {
    renderFeeds({
      [feeds.list]: () =>
        pageOf([active], { captures_today: 0, daily_captures: 0 }),
    })
    expect(
      await screen.findByText(/saves no entry without a click/)
    ).toBeVisible()
    expect(screen.queryByText(/of 0 entries/)).toBeNull()
    expect(screen.queryByText(/Every new entry is saved/)).toBeNull()
    expect(screen.queryByLabelText(/Entries that are there/)).toBeNull()
  })

  it("goes to the next page", async () => {
    const calls = renderFeeds({
      [feeds.list]: ({ query }) =>
        query?.offset === 25
          ? pageOf([pending])
          : pageOf([active], { has_more: true }),
    })
    fireEvent.click(await screen.findByRole("button", { name: "Next" }))
    expect(
      await screen.findByRole("link", { name: "example.com" })
    ).toBeVisible()
    expect(calls.at(-1)?.query).toEqual({ limit: 25, offset: 25 })
  })

  it("reads again until the first read of a feed has ended", async () => {
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout"],
      shouldAdvanceTime: true,
    })
    let feed = pending
    renderFeeds({ [feeds.list]: () => pageOf([feed]) })
    expect(await screen.findByText("Waiting for the first read.")).toBeVisible()
    feed = { ...pending, state: "active", title: "Winter beds" }
    await act(() => vi.advanceTimersByTimeAsync(5000))
    expect(
      await screen.findByRole("link", { name: "Winter beds" })
    ).toBeVisible()
  })
})

describe("the list without feeds", () => {
  it("says that there is none", async () => {
    renderFeeds({ [feeds.list]: () => pageOf([]) })
    expect(await screen.findByText("You follow no feed yet.")).toBeVisible()
  })

  it.each([
    [{ kind: "offline" }, /You are offline/],
    [{ kind: "forbidden", status: 403 }, /Your account may not use feeds/],
    [{ kind: "terminal", status: 504 }, /did not answer in time/],
  ])("is not empty after a failure: %#", async (failure, words) => {
    let fails = true
    renderFeeds({
      [feeds.list]() {
        if (fails) throw failure
        return pageOf([active])
      },
    })
    expect(await screen.findByRole("alert")).toHaveTextContent(words)
    expect(screen.queryByText("You follow no feed yet.")).toBeNull()
    fails = false
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(
      await screen.findByRole("link", { name: "Garden notes" })
    ).toBeVisible()
  })

  it("explains itself in a deployment that reads no feeds", async () => {
    const calls = renderFeeds({
      "GET /v1/capabilities": () => ({ capabilities: [], services: [] }),
      [feeds.list]: failing({ kind: "terminal", status: 500 }),
    })
    expect(
      await screen.findByText("Not available in this deployment")
    ).toBeVisible()
    expect(screen.queryByRole("link", { name: "Feeds" })).toBeNull()
    expect(calls.some(({ path }) => path === "/v1/feeds")).toBe(false)
  })
})
