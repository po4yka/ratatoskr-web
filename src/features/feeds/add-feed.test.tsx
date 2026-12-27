import { fireEvent, screen, waitFor } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import {
  active,
  feeds,
  pageOf,
  pending,
  renderFeeds,
  type Feed,
} from "@/test/feed-fixtures"
import { failing } from "@/test/library-fixtures"

const writes = (calls: GatewayRequest[]) =>
  calls.filter(({ method }) => method === "POST")

/** An answer with its status, as the gateway tells it. */
const answered = (status: number, feed: Feed) => (request: GatewayRequest) => {
  request.onStatus?.(status)
  return feed
}

async function add(address: string) {
  fireEvent.change(
    await screen.findByLabelText("Address of a feed or a site"),
    {
      target: { value: address },
    }
  )
  fireEvent.click(screen.getByRole("button", { name: "Follow the feed" }))
}

describe("adding a feed", () => {
  it("says before that each entry is saved and can cost an analysis", async () => {
    renderFeeds()
    const words = await screen.findByText(/Every new entry is saved/)
    expect(words).toHaveTextContent("without a further step")
    expect(words).toHaveTextContent("can cost an analysis")
  })

  it("sends the address with the number of entries, and reads the list", async () => {
    let items: Feed[] = []
    const calls = renderFeeds({
      [feeds.list]: () => pageOf(items),
      [feeds.add](request) {
        items = [pending]
        return answered(201, pending)(request)
      },
    })
    fireEvent.change(await screen.findByLabelText(/Entries that are there/), {
      target: { value: "3" },
    })
    await add(" example.com ")

    expect(
      await screen.findByText(/^You follow example\.com now/)
    ).toBeVisible()
    expect(writes(calls)[0].body).toEqual({
      address: "example.com",
      capture_newest: 3,
    })
    expect(
      await screen.findByRole("link", { name: "example.com" })
    ).toBeVisible()
    expect(screen.getByLabelText("Address of a feed or a site")).toHaveValue("")
    expect(screen.getByRole("link", { name: "Open the feed" })).toHaveAttribute(
      "href",
      `/feeds/${pending.feed_id}`
    )
    // The address can hold a token.
    expect(window.location.href).not.toContain("example.com")
  })

  it("says that nothing changed for a feed that is there already", async () => {
    renderFeeds({ [feeds.add]: answered(200, active) })
    await add("example.org/feed.xml")
    expect(
      await screen.findByText(
        "You follow Garden notes already. Nothing changed."
      )
    ).toBeVisible()
  })

  it.each([
    [{ kind: "invalid", status: 400 }, /This address cannot be a feed/],
    [
      {
        kind: "terminal",
        status: 409,
        code: "platform.feed.limit_reached",
      },
      /You follow 200 feeds, and more are not possible/,
    ],
    [{ kind: "terminal", status: 503 }, /This installation reads no feeds/],
    [{ kind: "offline" }, /not known whether the feed was added/],
    [{ kind: "terminal", status: 504 }, /You can add it again/],
  ])(
    "says what went wrong, and keeps the address: %#",
    async (failure, words) => {
      renderFeeds({ [feeds.add]: failing(failure) })
      await add("example.org/feed.xml?key=not-for-a-page")
      const alert = await screen.findByRole("alert")
      expect(alert).toHaveTextContent(words)
      expect(alert).not.toHaveTextContent("not-for-a-page")
      expect(screen.getByLabelText("Address of a feed or a site")).toHaveValue(
        "example.org/feed.xml?key=not-for-a-page"
      )
    }
  )

  it("takes no second request while one runs", async () => {
    const calls = renderFeeds({ [feeds.add]: () => new Promise(() => {}) })
    await add("example.org")
    fireEvent.click(screen.getByRole("button", { name: "Follow the feed" }))
    await waitFor(() =>
      expect(screen.getByText("Sending the address")).toBeVisible()
    )
    expect(writes(calls)).toHaveLength(1)
  })
})

it("keeps a new address typed while a subscription is being added", async () => {
  let finish: (feed: Feed) => void = () => undefined
  const first = new Promise<Feed>((resolve) => {
    finish = resolve
  })
  const calls = renderFeeds({
    [feeds.add](request) {
      request.onStatus?.(201)
      return writes(calls).length === 1 ? first : active
    },
  })
  await add("example.com")
  expect(await screen.findByText("Sending the address")).toBeVisible()
  fireEvent.change(screen.getByLabelText("Address of a feed or a site"), {
    target: { value: "example.org/feed.xml" },
  })
  finish(pending)
  expect(await screen.findByText(/^You follow example\.com now/)).toBeVisible()
  expect(screen.getByLabelText("Address of a feed or a site")).toHaveValue(
    "example.org/feed.xml"
  )
  fireEvent.click(screen.getByRole("button", { name: "Follow the feed" }))
  await waitFor(() => expect(writes(calls)).toHaveLength(2))
  expect(writes(calls)[1].body).toEqual({
    address: "example.org/feed.xml",
    capture_newest: 0,
  })
})
