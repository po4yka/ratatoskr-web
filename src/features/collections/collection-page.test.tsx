import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"
import {
  ANALYSIS,
  collection,
  failing,
  listOf,
  renderLibrary,
  routes,
  type Answers,
} from "@/test/library-fixtures"

type Item = components["schemas"]["LibraryCollectionItem"]
const first: Item = {
  position: 0,
  analysis_id: ANALYSIS,
  document_id: "document-1",
  title: "First",
  read_state: "unread",
}
const second: Item = {
  position: 1,
  analysis_id: "018f0000-0000-7000-8000-00000000f002",
  document_id: "document-2",
  title: "Second",
  read_state: "read",
}
const source: Item = {
  position: 2,
  analysis_id: null,
  document_id: "document-3",
  title: null,
  read_state: null,
}

const contentOf = (
  content: Item[]
): components["schemas"]["LibraryCollectionItemPage"] => ({
  ...listOf(content),
  name: collection.name,
  item_count: content.length,
})

const path = `/collections/${collection.collection_id}`
const items = `GET ${routes.collection}`
const open = (answers: Answers = {}) =>
  renderLibrary(path, { [items]: () => contentOf([first, second]), ...answers })
const writes = (calls: GatewayRequest[]) =>
  calls
    .filter(({ method = "GET" }) => method !== "GET")
    .map(({ method, path: to, body }) => ({ method, path: to, body }))
const titles = () =>
  within(screen.getByRole("list", { name: "Documents" }))
    .getAllByRole("listitem")
    .map((row) => row.querySelector("a, p")!.textContent)

describe("one collection", () => {
  it("shows its name and its documents in their order", async () => {
    open()

    expect(
      await screen.findByRole("heading", { level: 1, name: "Reading" })
    ).toBeInTheDocument()
    expect(await screen.findByRole("link", { name: "First" })).toHaveAttribute(
      "href",
      `/documents/${ANALYSIS}`
    )
    expect(titles()).toEqual(["First", "Second"])
  })

  it("takes the name and the count from the answer about it", async () => {
    const calls = open({
      [items]: () => ({ ...contentOf([first]), name: "Law", item_count: 41 }),
    })

    expect(
      await screen.findByRole("heading", { level: 1, name: "Law" })
    ).toBeInTheDocument()
    expect(screen.getByText("41 documents")).toBeInTheDocument()
    expect(
      calls.filter(({ path: from }) => from === "/v1/library/collections")
    ).toEqual([])
  })

  it("offers nothing for a source without an analysis", async () => {
    open({ [items]: () => contentOf([source]) })

    const row = within(
      (await screen.findByText("Document without a title")).closest("li")!
    )
    expect(row.getByText(/has no analysis/i)).toBeInTheDocument()
    expect(row.queryByRole("link")).toBeNull()
    expect(row.queryByRole("button")).toBeNull()
  })

  it("tells an empty collection from a missing one", async () => {
    open({ [items]: () => contentOf([]) })
    expect(
      await screen.findByText(/this collection has no document/i)
    ).toBeInTheDocument()
  })

  it.each([
    { kind: "not-found", status: 404 },
    { kind: "invalid", status: 400 },
  ])("says that there is no such collection after %j", async (failure) => {
    open({ [items]: failing(failure) })
    expect(
      await screen.findByRole("heading", { name: "No such collection" })
    ).toBeInTheDocument()
  })
})

describe("changing one collection", () => {
  it("moves a document by one place and keeps the focus on its control", async () => {
    let order = [first, second]
    const calls = open({
      [items]: () => contentOf(order),
      [`PUT ${routes.collectionItem}`]: () => {
        order = [
          { ...second, position: 0 },
          { ...first, position: 1 },
        ]
      },
    })

    const up = await screen.findByRole("button", { name: "Move First up" })
    expect(up).toHaveAttribute("aria-disabled", "true")
    const down = screen.getByRole("button", { name: "Move First down" })
    down.focus()
    fireEvent.click(down)

    await waitFor(() => expect(titles()).toEqual(["Second", "First"]))
    expect(writes(calls)).toEqual([
      { method: "PUT", path: routes.collectionItem, body: { position: 1 } },
    ])
    expect(screen.getByText("First is now at place 2.")).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Move First down" })
    ).toHaveFocus()
  })

  it("takes a document out and says that it stays in the archive", async () => {
    let order = [first, second]
    const calls = open({
      [items]: () => contentOf(order),
      [`DELETE ${routes.collectionItem}`]: () => {
        order = [{ ...second, position: 0 }]
      },
    })

    fireEvent.click(
      await screen.findByRole("button", { name: "Take out First" })
    )

    expect(
      await screen.findByText(/First is out of this collection.*archive/i)
    ).toBeInTheDocument()
    await waitFor(() => expect(titles()).toEqual(["Second"]))
    expect(writes(calls)).toHaveLength(1)
  })

  it("says that the outcome of a move is not known", async () => {
    open({ [`PUT ${routes.collectionItem}`]: failing({ kind: "offline" }) })

    fireEvent.click(
      await screen.findByRole("button", { name: "Move First down" })
    )

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /not known whether the document was moved/i
    )
  })

  it("asks before it deletes the collection and goes back to the list", async () => {
    const calls = open({ [`DELETE ${routes.collection}`]: () => undefined })

    fireEvent.click(
      await screen.findByRole("button", { name: "Delete the collection…" })
    )
    const dialog = await screen.findByRole("alertdialog")
    expect(dialog).toHaveTextContent(/Reading.*documents stay/i)
    expect(writes(calls)).toEqual([])
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Delete the collection" })
    )

    expect(
      await screen.findByRole("heading", { level: 1, name: "Collections" })
    ).toBeInTheDocument()
    expect(window.location.pathname).toBe("/collections")
  })
})
