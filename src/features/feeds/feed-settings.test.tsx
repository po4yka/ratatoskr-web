import { fireEvent, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import { active, feeds, renderFeed, type Feed } from "@/test/feed-fixtures"
import { failing } from "@/test/library-fixtures"

const changes = (calls: GatewayRequest[]) =>
  calls.filter(({ method }) => method === "PATCH").map(({ body }) => body)
const press = async (name: string) =>
  fireEvent.click(await screen.findByRole("button", { name }))
/** Answers a change with the feed after it. */
const changing =
  (feed: Feed, more: Partial<Feed> = {}) =>
  ({ body }: GatewayRequest) => ({ ...feed, ...(body as object), ...more })

describe("the settings of a feed", () => {
  const type = async (label: string, value: string) =>
    fireEvent.change(await screen.findByLabelText(label), { target: { value } })

  it("sends only what changed", async () => {
    const calls = renderFeed(active, {
      [feeds.change(active)]: changing(active),
    })
    await type("Entries to save on a day", "4")
    await press("Save the settings")
    expect(await screen.findByText("The settings are saved.")).toBeVisible()
    expect(changes(calls)).toEqual([{ daily_captures: 4 }])
    expect(screen.getByLabelText("Entries to save on a day")).toHaveValue(4)
  })

  it("brings the title of the feed back with an empty one", async () => {
    const calls = renderFeed(active, {
      [feeds.change(active)]: changing(active, { title: "The site's title" }),
    })
    await type("Title", "")
    await press("Save the settings")
    expect(
      await screen.findByRole("heading", { level: 1, name: "The site's title" })
    ).toBeVisible()
    expect(changes(calls)).toEqual([{ title: "" }])
    expect(screen.getByLabelText("Title")).toHaveValue("The site's title")
  })

  it.each(["0", "51", "2.5", ""])(
    "does not send the bound %j",
    async (bound) => {
      const calls = renderFeed()
      await type("Entries to save on a day", bound)
      await press("Save the settings")
      expect(changes(calls)).toEqual([])
    }
  )

  it("sends nothing when nothing changed", async () => {
    const calls = renderFeed()
    await press("Save the settings")
    expect(await screen.findByText("Nothing changed.")).toBeVisible()
    expect(changes(calls)).toEqual([])
  })
})

describe("the end of a subscription", () => {
  const ends = (calls: GatewayRequest[]) =>
    calls.filter(({ method }) => method === "DELETE")

  it("asks first, and says what stays", async () => {
    const calls = renderFeed(active, { [feeds.end]: () => undefined })
    await press("End the subscription…")
    const dialog = await screen.findByRole("alertdialog", {
      name: "End the subscription to Garden notes?",
    })
    expect(dialog).toHaveTextContent("What was saved from it stays")
    expect(ends(calls)).toHaveLength(0)
    fireEvent.click(
      within(dialog).getByRole("button", { name: "End the subscription" })
    )
    expect(
      await screen.findByRole("heading", { level: 1, name: "Feeds" })
    ).toBeVisible()
    expect(ends(calls)).toHaveLength(1)
  })

  it("stays when the answer is not clear", async () => {
    renderFeed(active, { [feeds.end]: failing({ kind: "offline" }) })
    await press("End the subscription…")
    await press("End the subscription")
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "not known whether the subscription ended"
    )
  })
})

it("keeps edits made while settings are being saved", async () => {
  let finish: (feed: Feed) => void = () => undefined
  const first = new Promise<Feed>((resolve) => {
    finish = resolve
  })
  const calls = renderFeed(active, {
    [feeds.change(active)]: (request) =>
      changes(calls).length === 1 ? first : changing(active)(request),
  })
  fireEvent.change(await screen.findByLabelText("Title"), {
    target: { value: "First title" },
  })
  await press("Save the settings")
  expect(
    await screen.findByRole("button", { name: "Saving the settings…" })
  ).toBeVisible()
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Next title" },
  })
  fireEvent.change(screen.getByLabelText("Entries to save on a day"), {
    target: { value: "5" },
  })
  finish({ ...active, title: "First title" })
  expect(await screen.findByText("The settings are saved.")).toBeVisible()
  expect(screen.getByLabelText("Title")).toHaveValue("Next title")
  expect(screen.getByLabelText("Entries to save on a day")).toHaveValue(5)
  await press("Save the settings")
  expect(changes(calls)).toEqual([
    { title: "First title" },
    { title: "Next title", daily_captures: 5 },
  ])
})
