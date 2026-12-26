import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import {
  capabilitiesWith,
  github,
  lists,
  renderGithub,
  repositories,
  repository,
  unread,
} from "@/test/github-fixtures"
import { failing } from "@/test/library-fixtures"

const queries = (calls: GatewayRequest[]) =>
  calls
    .filter(({ path }) => path === "/v1/gh/repositories")
    .map(({ query }) => query)
const link = (name: string) => screen.findByRole("link", { name })

describe("the repositories", () => {
  it("lists them, and each leads to its page", async () => {
    renderGithub("/github")

    expect(await link("acme/widget-1")).toHaveAttribute(
      "href",
      `/github/${repository.id}`
    )
    const row = within((await link("acme/widget-1")).closest("li")!)
    expect(row.getByText(/Starred, tracked/)).toBeInTheDocument()
    expect(row.getByText(/In the list Reading/)).toBeInTheDocument()
  })

  it("shows a description as text and never as markup", async () => {
    renderGithub("/github")
    expect(
      await screen.findByText("Widgets for <b>everyone</b>")
    ).toBeInTheDocument()
  })

  it("says that GitHub gave no details of a repository yet", async () => {
    renderGithub("/github")
    const row = within((await link(unread.full_name!)).closest("li")!)
    expect(row.getByText(/no details from GitHub yet/i)).toBeInTheDocument()
    expect(row.queryByText(/null|0 stars/)).toBeNull()
  })

  it("filters by the address and by the controls", async () => {
    const [list] = lists.items
    const calls = renderGithub("/github?relation=tracked")
    await link("acme/widget-1")
    expect(queries(calls)).toEqual([{ relation: "tracked" }])

    await screen.findByRole("option", { name: "Reading" })
    fireEvent.change(screen.getByLabelText("Star list"), {
      target: { value: list.id },
    })

    await waitFor(() =>
      expect(queries(calls).at(-1)).toEqual({
        relation: "tracked",
        list_id: list.id,
      })
    )
    expect(window.location.search).toBe(`?relation=tracked&list=${list.id}`)
  })

  it("loads more behind what is there, also after a failure", async () => {
    let works = false
    const calls = renderGithub("/github", {
      [github.repositories]: ({ query }) => {
        if (query?.cursor === undefined)
          return { items: [repository], next_cursor: "next" }
        if (!works) return failing({ kind: "offline" })()
        return { items: [unread], next_cursor: null }
      },
    })

    fireEvent.click(await screen.findByRole("button", { name: "Load more" }))
    expect(await screen.findByRole("alert")).toHaveTextContent(/offline/i)
    expect(await link("acme/widget-1")).toBeInTheDocument()
    works = true
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))

    expect(await link("acme/unread")).toBeInTheDocument()
    expect(queries(calls).at(-1)).toEqual({ cursor: "next" })
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull()
  })

  it("starts again when the server does not know the place any more", async () => {
    let isOld = true
    const calls = renderGithub("/github", {
      [github.repositories]: ({ query }) => {
        if (query?.cursor === undefined) return repositories
        if (isOld) return failing({ kind: "invalid", status: 400 })()
        return { items: [], next_cursor: null }
      },
    })

    fireEvent.click(await screen.findByRole("button", { name: "Load more" }))
    await screen.findByRole("alert")
    isOld = false
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))

    await waitFor(() => expect(queries(calls)).toHaveLength(3))
    expect(queries(calls).at(-1)).toEqual({})
  })

  it.each([
    ["/github", "Your catalog has no repository yet."],
    ["/github?relation=tracked", "No repository matches these filters."],
  ])("tells what is empty at %s", async (path, text) => {
    renderGithub(path, {
      [github.repositories]: () => ({ items: [], next_cursor: null }),
    })
    expect(await screen.findByText(text)).toBeInTheDocument()
  })

  it("says that a star list is not there", async () => {
    renderGithub(`/github?list=${lists.items[0].id}`, {
      [github.repositories]: failing({ kind: "not-found", status: 404 }),
    })
    expect(
      await screen.findByText(/there is no such star list/i)
    ).toBeInTheDocument()
  })
})

describe("a deployment and its GitHub Catalog", () => {
  it("does not offer the page without the service", async () => {
    const calls = renderGithub("/github", {
      "GET /v1/capabilities": () => capabilitiesWith("claude"),
    })
    await screen.findByText(/not available in this deployment/i)
    // The archive is the only source, so it needs no menu.
    expect(screen.getByRole("link", { name: "Claude Archive" })).toBeVisible()
    expect(screen.queryByRole("button", { name: "Sources" })).toBeNull()
    expect(screen.queryByRole("link", { name: "GitHub" })).toBeNull()
    expect(queries(calls)).toEqual([])
  })

  it.each([
    [502, /GitHub Catalog does not answer now/],
    [503, /GitHub Catalog does not answer now/],
    [504, /did not answer in time/],
  ])(
    "says after a %i that the service does not answer, and the rest works",
    async (status, text) => {
      const down = failing({ kind: "terminal", status })
      renderGithub("/github", {
        [github.account]: down,
        [github.lists]: down,
        [github.repositories]: down,
      })

      expect((await screen.findAllByText(text)).length).toBeGreaterThan(0)
      expect(screen.queryByText(/no repository/i)).toBeNull()
      fireEvent.click(screen.getByRole("link", { name: "Search" }))
      expect(
        await screen.findByRole("searchbox", { name: "Search archive" })
      ).toBeInTheDocument()
    }
  )
})
