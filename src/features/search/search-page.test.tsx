import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import {
  ANALYSIS,
  failing,
  item,
  pageOf,
  renderLibrary,
  routes,
} from "@/test/library-fixtures"

const searches = (calls: GatewayRequest[]) =>
  calls
    .filter(({ path }) => path === "/v1/library/search")
    .map(({ query }) => query)
const field = () => screen.findByRole("searchbox", { name: "Search archive" })

beforeEach(() => localStorage.clear())

describe("the search page", () => {
  it("browses the archive and links each result to its analysis", async () => {
    const calls = renderLibrary("/")

    const link = await screen.findByRole("link", { name: item.title })
    expect(link).toHaveAttribute("href", `/documents/${ANALYSIS}`)
    const row = within(link.closest("li")!)
    expect(row.getByText("Unread")).toBeInTheDocument()
    expect(searches(calls)).toEqual([{ limit: 25, offset: 0 }])
  })

  it("asks for the text, the filter and the page of the address", async () => {
    const calls = renderLibrary("/?q=evidence&read=unread&page=3", {
      [routes.search]: () => pageOf([item], { offset: 50, has_more: true }),
    })

    expect(await field()).toHaveValue("evidence")
    await screen.findByText("Page 3")
    expect(searches(calls)).toEqual([
      { q: "evidence", read_state: "unread", limit: 25, offset: 50 },
    ])
  })

  it("sends a search when it is submitted, not for each letter", async () => {
    const calls = renderLibrary("/?page=2")
    const input = await field()
    await screen.findByRole("link", { name: item.title })

    fireEvent.change(input, { target: { value: " what " } })
    expect(searches(calls)).toHaveLength(1)
    fireEvent.submit(input.closest("form")!)

    await waitFor(() => expect(window.location.search).toBe("?q=what"))
    await waitFor(() =>
      expect(searches(calls).at(-1)).toEqual({
        q: "what",
        limit: 25,
        offset: 0,
      })
    )
  })

  it("filters by the read state and starts at the first page", async () => {
    renderLibrary("/?q=what&page=2")

    fireEvent.change(await screen.findByLabelText("Read state"), {
      target: { value: "read" },
    })

    await waitFor(() =>
      expect(window.location.search).toBe("?q=what&read=read")
    )
  })

  it("goes on as long as the server has more", async () => {
    renderLibrary("/", {
      [routes.search]: ({ query }) =>
        pageOf([item], { has_more: query?.offset === 0 }),
    })

    expect(
      await screen.findByRole("button", { name: "Previous" })
    ).toBeDisabled()
    fireEvent.click(screen.getByRole("button", { name: "Next" }))

    expect(await screen.findByText("Page 2")).toBeInTheDocument()
    expect(window.location.search).toBe("?page=2")
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled()
  })

  it("shows the marks of the server and every other markup as text", async () => {
    renderLibrary("/?q=find", {
      [routes.search]: () =>
        pageOf([
          { ...item, snippet: "He <b>found</b> <img src=x> and <b>finds" },
        ]),
    })

    await screen.findByRole("link", { name: item.title })
    const marks = [...document.querySelectorAll("mark")]
    expect(marks.map((mark) => mark.textContent)).toEqual(["found", "finds"])
    expect(screen.getByText(/<img src=x> and/)).toBeInTheDocument()
    expect(document.querySelector("main img")).toBeNull()
  })

  it.each([
    ["/?q=nothing", /no results/i],
    ["/?read=unread", /no results/i],
    ["/", /your archive is empty/i],
    ["/?page=9", /no results on this page/i],
  ])("tells what is empty at %s", async (path, message) => {
    renderLibrary(path, { [routes.search]: () => pageOf([]) })

    expect(
      await screen.findByRole("heading", { name: message })
    ).toBeInTheDocument()
  })

  it.each([
    [{ kind: "offline" }, /you are offline/i],
    [{ kind: "terminal", status: 503 }, /library does not answer/i],
    [{ kind: "terminal", status: 504 }, /in time/i],
    [{ kind: "invalid", status: 400 }, /does not accept this search/i],
  ])("explains %j and tries again", async (failure, message) => {
    let works = false
    renderLibrary("/", {
      [routes.search]: () => (works ? pageOf([item]) : failing(failure)()),
    })

    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent(message)
    expect(screen.queryByText(/empty|no results/i)).not.toBeInTheDocument()

    works = true
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }))
    expect(
      await screen.findByRole("link", { name: item.title })
    ).toBeInTheDocument()
  })
})

describe("the search form", () => {
  it("refuses a text that is too long before the server does", async () => {
    const calls = renderLibrary("/")
    const input = await field()

    fireEvent.change(input, { target: { value: "😀".repeat(513) } })
    fireEvent.click(await screen.findByRole("button", { name: "Search" }))

    expect(
      await screen.findByText(/at most 512 characters/i)
    ).toBeInTheDocument()
    expect(input).toHaveAttribute("aria-invalid", "true")
    expect(searches(calls)).toHaveLength(1)

    fireEvent.change(input, { target: { value: "😀".repeat(512) } })
    fireEvent.click(screen.getByRole("button", { name: "Search" }))
    await waitFor(() => expect(searches(calls)).toHaveLength(2))
    expect(screen.queryByText(/at most 512/i)).not.toBeInTheDocument()
  })

  it("sends one search at a time and keeps the focus on its button", async () => {
    let answer!: (page: unknown) => void
    const calls = renderLibrary("/", {
      [routes.search]: () => new Promise((resolve) => (answer = resolve)),
    })

    const button = await screen.findByRole("button", { name: "Searching…" })
    button.focus()
    fireEvent.click(button)
    expect(searches(calls)).toHaveLength(1)

    answer(pageOf([item]))
    expect(await screen.findByRole("button", { name: "Search" })).toHaveFocus()
  })

  it("is not there when the deployment has no library", async () => {
    const calls = renderLibrary("/", {
      "GET /v1/capabilities": () => ({ capabilities: [], services: [] }),
    })

    await screen.findByText(/not available in this deployment/i)
    expect(screen.queryByRole("link", { name: "Search" })).toBeNull()
    expect(searches(calls)).toEqual([])
  })
})
