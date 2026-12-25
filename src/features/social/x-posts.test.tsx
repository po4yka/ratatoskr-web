import { screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { capabilitiesWith } from "@/test/github-fixtures"
import { ANALYSIS, failing } from "@/test/library-fixtures"
import {
  renderPost,
  renderSocial,
  routesOf,
  social,
} from "@/test/social-fixtures"

const [captured, bookmarked, linked] = social.x.posts.items
const routes = routesOf("x")
const REMOVED = "2026-08-19T06:30:05Z"
const removed = {
  ...bookmarked,
  bookmark: { ...bookmarked.bookmark!, observed_removed_at: REMOVED },
}
const timeOf = (value: string) => new Date(value).toLocaleString()

const rows = async () =>
  within(await screen.findByRole("list", { name: "Posts" }))
    .getAllByRole("listitem")
    .map((row) => within(row))

describe("the saved posts of X", () => {
  it("says of each entry whether it is a bookmark or a capture", async () => {
    renderSocial("x")
    const [capture, bookmark, link] = await rows()

    expect(capture.getByText(/with the browser extension/)).toBeInTheDocument()
    expect(capture.queryByText(/bookmark at/i)).toBeNull()
    expect(bookmark.getByText(/^Your bookmark at X/)).toBeInTheDocument()
    expect(link.getByText(/^Saved by its link/)).toBeInTheDocument()
    expect(link.getByText("Saved without its text.")).toBeInTheDocument()
    expect(link.getByRole("link")).toHaveAttribute(
      "href",
      `/social/x/${linked.source_id}`
    )
  })

  it("names a bookmark by the time of the post and not by that of the scan", async () => {
    renderSocial("x")
    const [capture, bookmark] = await rows()
    expect(bookmark.getByRole("link")).toHaveTextContent(
      `fixture_author, published ${timeOf(bookmarked.published_at!)}`
    )
    expect(bookmark.queryByText(new RegExp("saved", "i"))).toBeNull()
    expect(capture.getByRole("link")).toHaveTextContent(
      `fixture_author, ${timeOf(captured.collected_at)}`
    )
  })

  it("does not give the time of a scan for one of the post", async () => {
    renderSocial("x", {
      [routes.posts]: () => ({
        items: [{ ...bookmarked, published_at: null }],
        next_cursor: null,
      }),
    })
    const [bookmark] = await rows()
    expect(bookmark.getByRole("link")).toHaveTextContent(
      `fixture_author, found ${timeOf(bookmarked.collected_at)}`
    )
  })

  it("keeps a bookmark that is gone, with a mark", async () => {
    renderSocial("x", {
      [routes.posts]: () => ({ items: [removed], next_cursor: null }),
    })
    const [bookmark] = await rows()
    expect(
      bookmark.getByText(/No longer in your bookmarks at X/)
    ).toBeInTheDocument()
  })

  it("asks for no data export and takes none", async () => {
    const calls = renderSocial("x", {
      "GET /v1/capabilities": () => ({
        ...capabilitiesWith("x"),
        capabilities: ["social_exports.instagram", "social_exports.threads"],
      }),
    })
    await rows()
    expect(calls.some(({ path }) => path.includes("export"))).toBe(false)
    expect(screen.queryByText(/data export/i)).toBeNull()
  })

  it("says that the archive of X does not answer", async () => {
    renderSocial("x", {
      [routes.posts]: failing({ kind: "terminal", status: 503 }),
    })
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The archive of X does not answer now."
    )
  })

  it("is not there without the service", async () => {
    renderSocial("x", {
      "GET /v1/capabilities": () => capabilitiesWith("threads"),
    })
    expect(
      await screen.findByText(/not available in this deployment/i)
    ).toBeInTheDocument()
  })
})

describe("one saved post of X", () => {
  const open = (changes = {}) =>
    renderPost("x", {
      [routes.post]: () => ({ ...social.x.post, ...changes }),
      [routes.analysis]: () => ({
        analysis_id: ANALYSIS,
        analyzed_at: "2026-08-18T05:30:00Z",
      }),
    })
  const card = async (name: string) =>
    within((await screen.findByRole("heading", { name })).closest("section")!)

  it("shows its text and the way to X and to its analysis", async () => {
    open({ text: "<b>A</b> post" })
    expect(await screen.findByText("<b>A</b> post")).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "Open the post at X" })
    ).toHaveAttribute("href", social.x.post.permalink)
    expect(
      await screen.findByRole("link", { name: "Open the analysis" })
    ).toHaveAttribute("href", `/documents/${ANALYSIS}`)
  })

  it("calls no time of a scan the time of saving", async () => {
    open()
    const bookmark = await card("Bookmark")
    expect(
      bookmark.getByText(/X does not say when you saved it/)
    ).toBeInTheDocument()
    expect(bookmark.getByText("First seen by a scan")).toBeInTheDocument()
    expect(bookmark.getByText("Last seen by a scan")).toBeInTheDocument()
    expect(bookmark.queryByText("Seen as removed")).toBeNull()
    const provenance = await card("Provenance")
    expect(provenance.getByText("Published")).toBeInTheDocument()
    expect(provenance.getByText("Start of the scan")).toBeInTheDocument()
    expect(provenance.queryByText("Collected")).toBeNull()
    expect(provenance.getByText("Your bookmark at X")).toBeInTheDocument()
  })

  it("says when the bookmark was seen as removed", async () => {
    open({ bookmark: removed.bookmark })
    const bookmark = await card("Bookmark")
    expect(bookmark.getByText("Seen as removed")).toBeInTheDocument()
    expect(
      bookmark.getByText(/No longer in your bookmarks at X/)
    ).toBeInTheDocument()
  })

  it("has no bookmark for a capture, and says that the time is not known", async () => {
    open({ ...captured, text: "A captured post." })
    const provenance = await card("Provenance")
    expect(provenance.getByText("Not known")).toBeInTheDocument()
    expect(provenance.getByText("Collected")).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Bookmark" })).toBeNull()
  })
})

describe("a post without its text", () => {
  it.each(["x", "threads", "instagram"] as const)(
    "says how to add the text of a post of %s",
    async (provider) => {
      renderPost(provider, {
        [routesOf(provider).post]: () => ({
          ...social[provider].post,
          text: null,
        }),
      })
      expect(
        await screen.findByText("Saved without its text.")
      ).toBeInTheDocument()
      expect(
        screen.getByText(
          "To add the text, open the post and click the browser extension."
        )
      ).toBeInTheDocument()
    }
  )

  it("says nothing about it when the text is there", async () => {
    renderPost("x")
    await screen.findByText(social.x.post.text!)
    expect(screen.queryByText(/to add the text/i)).toBeNull()
  })
})
