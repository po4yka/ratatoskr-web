import { fireEvent, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { capabilitiesWith } from "@/test/github-fixtures"
import { ANALYSIS, failing } from "@/test/library-fixtures"
import {
  renderPost,
  renderSocial,
  routesOf,
  social,
  type Provider,
} from "@/test/social-fixtures"

const posts = async () =>
  within(await screen.findByRole("list", { name: "Posts" }))
const rows = async () => (await posts()).getAllByRole("listitem")
const missing = failing({ kind: "not-found", status: 404 })

describe("the saved posts", () => {
  it("says how a post of Threads was saved, and that its text is not there", async () => {
    const { items } = social.threads.posts
    renderSocial("threads", {
      [routesOf("threads").posts]: () => ({
        items: [{ ...items[0], excerpt: null }, items[1]],
        next_cursor: null,
      }),
    })
    const [saved, exported] = (await rows()).map((row) => within(row))

    expect(saved.getByRole("link")).toHaveAttribute(
      "href",
      `/social/threads/${social.threads.posts.items[0].source_id}`
    )
    expect(saved.getByText(/with the browser extension/i)).toBeInTheDocument()
    expect(saved.getByText("Saved without its text.")).toBeInTheDocument()
    expect(
      exported.getByText("A short reply about composition")
    ).toBeInTheDocument()
    expect(exported.getByText(/from a data export/i)).toBeInTheDocument()
  })

  it("names a post of Instagram without an author", async () => {
    renderSocial("instagram")
    const [saved, exported] = (await rows()).map((row) => within(row))
    expect(
      saved.getByRole("link", { name: /^Post without an author/ })
    ).toBeInTheDocument()
    expect(
      exported.getByRole("link", { name: /^example\.creator/ })
    ).toBeInTheDocument()
  })

  it.each(["threads", "instagram"] as const)(
    "never says that a post of %s is in the Saved list of the provider",
    async (provider) => {
      renderSocial(provider)
      await rows()
      expect(document.body).not.toHaveTextContent(/saved list|native/i)
    }
  )

  it.each(["threads", "instagram"] as const)(
    "shows no exports and no upload for %s without an export",
    async (provider) => {
      const calls = renderSocial(provider)
      await rows()
      await screen.findByRole("list", { name: "Posts" })
      expect(calls.map(({ path }) => path)).toContain(
        `/v1/${provider}/data-exports`
      )
      expect(screen.queryByText(/data exports/i)).toBeNull()
      expect(screen.queryByRole("button", { name: /upload/i })).toBeNull()
    }
  )

  it("shows an export with what its counts do not prove", async () => {
    renderSocial("threads", {
      [routesOf("threads").exports]: () => social.threads.exports,
    })
    const list = within(
      await screen.findByRole("list", { name: "Data exports" })
    )
    expect(list.getByText("Imported with warnings")).toBeInTheDocument()
    expect(list.getByText("only in the export: 1")).toBeInTheDocument()
    expect(
      list.getByText(social.threads.exports.items[0].completeness!.disclaimer)
    ).toBeInTheDocument()
    expect(
      list.getByText(/unknown export sections preserved/)
    ).toBeInTheDocument()
  })

  it("shows the export of Instagram with its own state and counts", async () => {
    renderSocial("instagram", {
      [routesOf("instagram").exports]: () => social.instagram.exports,
    })
    const list = within(
      await screen.findByRole("list", { name: "Data exports" })
    )
    expect(list.getByText("Imported and compared")).toBeInTheDocument()
    expect(list.getByText("unknown sections: 1")).toBeInTheDocument()
  })

  it("says that there is no post yet", async () => {
    renderSocial("threads", {
      [routesOf("threads").posts]: () => ({ items: [], next_cursor: null }),
    })
    expect(
      await screen.findByText(/your archive has no post of threads yet/i)
    ).toBeInTheDocument()
  })

  it.each(["threads", "instagram"] as const)(
    "does not offer %s without its service",
    async (provider) => {
      renderSocial(provider, {
        "GET /v1/capabilities": () => capabilitiesWith("claude"),
      })
      expect(
        await screen.findByText(/not available in this deployment/i)
      ).toBeInTheDocument()
    }
  )

  it.each([
    ["threads", "Threads"],
    ["instagram", "Instagram"],
  ] as const)(
    "says that the archive of %s does not answer",
    async (provider, name) => {
      renderSocial(provider, {
        [routesOf(provider).posts]: failing({ kind: "terminal", status: 503 }),
      })
      expect(await screen.findByRole("alert")).toHaveTextContent(
        `The archive of ${name} does not answer now.`
      )
    }
  )
})

describe("one saved post", () => {
  const open = (provider: Provider, changes = {}) =>
    renderPost(provider, {
      [routesOf(provider).post]: () => ({
        ...social[provider].post,
        ...changes,
      }),
      [routesOf(provider).analysis]: () => ({
        analysis_id: ANALYSIS,
        analyzed_at: "2026-08-18T05:30:00Z",
      }),
    })

  it("shows its text as text, its relations and the way to its analysis", async () => {
    open("threads", { text: "<b>Bold</b> claim" })
    expect(await screen.findByText("<b>Bold</b> claim")).toBeInTheDocument()
    expect(screen.getByText("reply: Example0")).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "Open the post at Threads" })
    ).toHaveAttribute("href", social.threads.post.permalink)
    expect(
      await screen.findByRole("link", { name: "Open the analysis" })
    ).toHaveAttribute("href", `/documents/${ANALYSIS}`)
  })

  it("says plainly that a post was saved without its text", async () => {
    open("instagram", {
      text: null,
      media: [{ archived: false, type: "reel" }],
    })
    expect(
      await screen.findByText("Saved without its text.")
    ).toBeInTheDocument()
    expect(
      screen.getByText("reel, its file is not in the archive")
    ).toBeInTheDocument()
    expect(screen.getByText(/^Available/)).toBeInTheDocument()
  })

  it("gives no way to an address that is not of the web", async () => {
    open("threads", { permalink: "javascript:alert(1)" })
    expect(await screen.findByText("javascript:alert(1)")).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: /open the post/i })).toBeNull()
  })

  it("shows values that it does not know as they are", async () => {
    open("instagram", {
      acquisition: {
        method: "carrier_pigeon",
        saved_authority: "hearsay",
        data_export_id: null,
      },
      availability: { state: "hidden_by_moon", observed_at: null },
    })
    expect(await screen.findByText("carrier_pigeon")).toBeInTheDocument()
    expect(screen.getByText("hearsay")).toBeInTheDocument()
    expect(screen.getByText(/hidden_by_moon/)).toBeInTheDocument()
  })

  it("says that there is no such post", async () => {
    renderPost("threads", {
      [routesOf("threads").post]: missing,
    })
    expect(
      await screen.findByRole("heading", { name: "No such post" })
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole("link", { name: "All posts of Threads" }))
    expect(await rows()).toHaveLength(2)
  })
})
