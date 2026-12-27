import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import {
  active,
  ANALYSIS,
  choosing,
  failed,
  feeds,
  OPERATION,
  renderFeed,
  renderFeeds,
  saved,
  waiting,
  type FeedEntry,
} from "@/test/feed-fixtures"
import { failing } from "@/test/library-fixtures"

const rowOf = async (title: string) =>
  within((await screen.findByText(title)).closest("li")!)
const reads = (calls: GatewayRequest[]) =>
  calls.filter(({ path }) => path.endsWith("/entries"))
const accepted = () => ({ operation_id: OPERATION, status: "accepted" })
const saveName = (entry: FeedEntry) => `Save this entry: ${entry.title}`

describe("the entries of a feed", () => {
  it("offers to save an entry again whose item was deleted", async () => {
    const gone = { ...saved, analysis_id: null, item_removed: true }
    renderFeed(active, {
      [feeds.entries]: () => ({ items: [gone], next_cursor: null }),
    })
    const row = await rowOf("Clay and cold")
    expect(row.getByText("Deleted from the library")).toBeVisible()
    expect(row.getByRole("button", { name: saveName(saved) })).toBeVisible()
  })

  it("leads to the page, the analysis or the operation of each", async () => {
    renderFeed()
    const first = await rowOf("Frost in the beds")
    expect(first.getByRole("link")).toHaveAttribute("href", waiting.url)
    expect(first.getByText("Waits for its turn")).toBeVisible()

    const second = await rowOf("Clay and cold")
    expect(second.getByText("Saved")).toBeVisible()
    expect(
      second.getByRole("link", { name: "Read the analysis" })
    ).toHaveAttribute("href", `/documents/${ANALYSIS}`)
    expect(second.queryByRole("button")).toBeNull()

    const third = await rowOf("A page behind a wall")
    expect(third.getByText("Not saved: the try failed")).toBeVisible()
    expect(
      third.getByRole("link", { name: "Open the operation" })
    ).toHaveAttribute("href", `/operations/${OPERATION}`)
    expect(third.getByRole("button", { name: saveName(failed) })).toBeVisible()
  })

  it.each<[Partial<FeedEntry>, string]>([
    [{ state: "known" }, "Not saved: it is an older entry"],
    [
      { state: "skipped" },
      "Not saved: it waited too long, or you deleted its page",
    ],
    [{ state: "captured", operation_status: "running" }, "Being saved"],
    [
      { state: "captured", operation_status: "partially_succeeded" },
      "Saved, but something is missing",
    ],
    [
      { state: "captured", operation_status: "cancelled" },
      "Not saved: it was stopped",
    ],
    [
      { state: "captured" },
      "Saved before; the operation is not known any more",
    ],
  ])("says what happened to an entry: %#", async (changes, words) => {
    renderFeed(active, {
      [feeds.entries]: () => ({ items: [{ ...waiting, ...changes }] }),
    })
    expect(await screen.findByText(words)).toBeVisible()
  })

  it("makes no link of another address than one of the web", async () => {
    renderFeed(active, {
      [feeds.entries]: () => ({
        items: [
          { ...waiting, url: "javascript:alert(1)", title: "<b>Bold</b>" },
        ],
      }),
    })
    const row = await rowOf("<b>Bold</b>")
    expect(row.queryByRole("link")).toBeNull()
  })

  it("shows one state, and goes on with its cursor", async () => {
    const calls = renderFeed(active, {
      [feeds.entries]: ({ query }) =>
        query?.cursor === undefined
          ? { items: [waiting], next_cursor: "place-2" }
          : { items: [{ ...waiting, entry_id: "2", title: "Older frost" }] },
    })
    await screen.findByText("Frost in the beds")
    fireEvent.change(screen.getByLabelText("Which entries"), {
      target: { value: "waiting" },
    })
    await waitFor(() =>
      expect(reads(calls).at(-1)?.query).toEqual({
        limit: 25,
        state: "waiting",
      })
    )
    expect(window.location.search).toBe("?entries=waiting")
    fireEvent.click(await screen.findByRole("button", { name: "Load more" }))
    expect(await screen.findByText("Older frost")).toBeVisible()
    expect(screen.getByText("Frost in the beds")).toBeVisible()
    expect(reads(calls).at(-1)?.query).toEqual({
      limit: 25,
      state: "waiting",
      cursor: "place-2",
    })
  })

  it("keeps the chosen state after a reload", async () => {
    const calls = renderFeeds({}, `/feeds/${active.feed_id}?entries=skipped`)
    expect(await screen.findByLabelText("Which entries")).toHaveValue("skipped")
    expect(reads(calls)[0].query).toEqual({ limit: 25, state: "skipped" })
  })

  it("divides no entry from a failed read", async () => {
    let fails = true
    renderFeed(active, {
      [feeds.entries]() {
        if (fails) throw { kind: "terminal", status: 500 }
        return { items: [] }
      },
    })
    expect(await screen.findByText("The entries could not load.")).toBeVisible()
    expect(screen.queryByText("No entry is here.")).toBeNull()
    fails = false
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(await screen.findByText("No entry is here.")).toBeVisible()
  })

  it("asks for none while the feed is not chosen", async () => {
    const calls = renderFeed(choosing)
    await screen.findByRole("group", { name: "Which feed do you want?" })
    expect(reads(calls)).toHaveLength(0)
  })
})

describe("saving an entry", () => {
  const press = async (entry: FeedEntry) => {
    const button = await screen.findByRole("button", { name: saveName(entry) })
    button.focus()
    fireEvent.click(button)
  }

  it("shows its operation, and keeps the focus in the row", async () => {
    const calls = renderFeed(active, { [feeds.save(waiting)]: accepted })
    await press(waiting)
    const row = await rowOf("Frost in the beds")
    const state = await row.findByText("Being saved")
    expect(
      row.getByRole("link", { name: "Open the operation" })
    ).toHaveAttribute("href", `/operations/${OPERATION}`)
    expect(row.queryByRole("button")).toBeNull()
    await waitFor(() => expect(state).toHaveFocus())
    expect(calls.filter(({ method }) => method === "POST")).toHaveLength(1)
  })

  it("believes the list when it comes again", async () => {
    let items = [waiting]
    renderFeed(active, {
      [feeds.entries]: () => ({ items }),
      [feeds.save(waiting)]: accepted,
    })
    await press(waiting)
    await screen.findByText("Being saved")
    items = [{ ...saved, entry_id: waiting.entry_id, title: waiting.title }]
    fireEvent.click(screen.getByRole("button", { name: "Refresh the entries" }))
    expect(
      await screen.findByRole("link", { name: "Read the analysis" })
    ).toBeVisible()
  })

  it("says that an answer is not clear, and can be asked again", async () => {
    renderFeed(active, {
      [feeds.save(waiting)]: failing({ kind: "offline" }),
    })
    await press(waiting)
    const row = await rowOf("Frost in the beds")
    expect(await row.findByRole("alert")).toHaveTextContent(
      "not known whether the entry is being saved"
    )
    expect(row.getByRole("button", { name: saveName(waiting) })).toBeEnabled()
  })
})
