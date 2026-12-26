import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"
import type { NavEntry } from "@/app/navigation"
import { gatewayOf, renderApp } from "@/test/app-harness"
import { menuEntry } from "@/test/navigation-menu"

const feeds: NavEntry = {
  id: "feeds",
  label: "Feeds",
  path: "/feeds",
  group: "sources",
}
const entries: readonly NavEntry[] = [
  { id: "search", label: "Search", path: "/" },
  { id: "tags", label: "Tags", path: "/tags" },
  feeds,
  { ...feeds, id: "sites", label: "Sites", path: "/sites" },
  { ...feeds, id: "notes", label: "Notes", requires: "notes.vaults" },
  { id: "ops", label: "Operations", path: "/ops", group: "operations" },
]

async function open(navEntries = entries) {
  const page = (name: string) => () =>
    Promise.resolve({ default: () => <h1>{name}</h1> })
  renderApp({
    gateway: gatewayOf(() =>
      Promise.resolve({ capabilities: ["library.search"], services: [] })
    ),
    navEntries,
    routeModules: { search: page("Search page"), tags: page("Tags page") },
  })
  return within(await screen.findByRole("navigation", { name: "Primary" }))
}

describe("the groups of the navigation", () => {
  beforeEach(() => {
    sessionStorage.clear()
    localStorage.clear()
    window.history.replaceState(null, "", "/")
  })

  it("keeps the daily pages as links and the sources in one menu", async () => {
    const navigation = await open()
    expect(navigation.getByRole("link", { name: "Search" })).toBeVisible()
    expect(navigation.getByRole("link", { name: "Tags" })).toBeVisible()
    expect(navigation.queryByRole("link", { name: "Feeds" })).toBeNull()

    expect(await menuEntry("Sources", "Feeds")).toHaveAttribute(
      "href",
      "/feeds"
    )
    // Notes needs a capability that is not there.
    expect(
      screen.getAllByRole("menuitem").map(({ textContent }) => textContent)
    ).toEqual(["Feeds", "Sites"])
  })

  it("shows a group of one entry as a link, and none for no entry", async () => {
    const navigation = await open(
      entries.filter(({ group }) => group !== "sources")
    )
    expect(navigation.getByRole("link", { name: "Operations" })).toBeVisible()
    expect(navigation.queryByRole("button")).toBeNull()
  })

  it("opens the page of an entry, closes, and leaves the focus to the page", async () => {
    await open([
      ...entries,
      { ...feeds, id: "tagged", label: "Tagged", path: "/tags" },
    ])
    await screen.findByRole("heading", { name: "Search page" })
    fireEvent.click(await menuEntry("Sources", "Tagged"))
    const heading = await screen.findByRole("heading", { name: "Tags page" })
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull())
    expect(heading).toHaveFocus()
  })
})
