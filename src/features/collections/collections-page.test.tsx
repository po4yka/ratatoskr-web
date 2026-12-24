import { fireEvent, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  collection,
  failing,
  listOf,
  nameTaken,
  renderLibrary,
  routes,
  type Answers,
} from "@/test/library-fixtures"

const address = `/collections/${collection.collection_id}`
const open = (answers?: Answers) => renderLibrary("/collections", answers)

async function create(name: string) {
  const field = await screen.findByLabelText("New collection")
  fireEvent.change(field, { target: { value: name } })
  fireEvent.click(screen.getByRole("button", { name: "Create the collection" }))
}

describe("the collections page", () => {
  it("lists the collections, and each leads to its address", async () => {
    open()

    const link = await screen.findByRole("link", { name: collection.name })
    expect(link).toHaveAttribute("href", address)
    expect(
      within(link.closest("li")!).getByText(/2 documents/)
    ).toBeInTheDocument()
  })

  it("says that there is no collection", async () => {
    open({ [routes.collections]: () => listOf([]) })
    expect(
      await screen.findByText("You have no collection.")
    ).toBeInTheDocument()
  })

  it("creates a collection and leads to it", async () => {
    open({
      [routes.createCollection]: () => ({
        collection_id: collection.collection_id,
        name: "Reading",
      }),
    })

    await create("Reading")

    expect(
      await screen.findByText(/The collection Reading is created/)
    ).toBeVisible()
    expect(screen.getByRole("link", { name: "Open Reading" })).toHaveAttribute(
      "href",
      address
    )
  })

  it("leads to the collection that already has the name", async () => {
    open({ [routes.createCollection]: failing(nameTaken) })

    await create("reading")

    expect(
      await screen.findByText(/You already have the collection Reading/)
    ).toBeVisible()
    expect(screen.getByRole("link", { name: "Open Reading" })).toHaveAttribute(
      "href",
      address
    )
  })
})
