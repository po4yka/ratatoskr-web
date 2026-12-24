import { fireEvent, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"
import {
  ANALYSIS,
  analysis,
  collection,
  failing,
  listOf,
  nameTaken,
  renderLibrary,
  routes,
  tag,
  type Answers,
} from "@/test/library-fixtures"

const { tag_id, name } = tag
const tagged = () => ({ ...analysis, tags: [{ tag_id, name }] })
const open = (answers?: Answers) =>
  renderLibrary(`/documents/${ANALYSIS}`, answers)

async function add(value: string) {
  const field = await screen.findByLabelText("Add a tag")
  fireEvent.change(field, { target: { value } })
  fireEvent.click(screen.getByRole("button", { name: "Add the tag" }))
}

beforeEach(() => localStorage.clear())

describe("the tags of a document", () => {
  it("shows them, and each leads to the documents with this tag", async () => {
    open({ [routes.analysis]: tagged })

    expect(
      await screen.findByRole("link", { name: "Evidence" })
    ).toHaveAttribute("href", `/?tag=${tag_id}`)
  })

  it("creates a tag and gives it to the document", async () => {
    const calls = open({
      [routes.createTag]: () => ({ tag_id, name }),
      [`PUT ${routes.itemTag}`]: () => undefined,
    })

    await add("Evidence")

    expect(
      await screen.findByText("The document has the tag Evidence.")
    ).toBeVisible()
    expect(screen.getByRole("link", { name: "Evidence" })).toBeInTheDocument()
    expect(calls.map(({ method, path }) => `${method} ${path}`)).toContain(
      `PUT ${routes.itemTag}`
    )
  })

  it("gives the tag that already has the name", async () => {
    open({
      [routes.createTag]: failing(nameTaken),
      [`PUT ${routes.itemTag}`]: () => undefined,
    })

    await add("evidence")

    expect(await screen.findByRole("link", { name: "Evidence" })).toBeVisible()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("says that a document cannot have more tags", async () => {
    open({
      [routes.createTag]: () => ({ tag_id, name }),
      [`PUT ${routes.itemTag}`]: failing({
        kind: "conflict",
        status: 409,
        code: "platform.library.tag_limit_reached",
      }),
    })

    await add("Evidence")

    expect(await screen.findByRole("alert")).toHaveTextContent(/100 tags/)
    expect(screen.queryByRole("link", { name: "Evidence" })).toBeNull()
  })

  it.each([
    ["an answer", () => undefined],
    ["the tag was gone already", failing({ kind: "not-found", status: 404 })],
  ])("takes a tag off after %s", async (_, answer) => {
    open({ [routes.analysis]: tagged, [`DELETE ${routes.itemTag}`]: answer })

    fireEvent.click(
      await screen.findByRole("button", { name: "Take off the tag Evidence" })
    )

    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "Evidence" })).toBeNull()
    )
    expect(
      screen.getByText("The document does not have the tag Evidence any more.")
    ).toBeVisible()
  })
})

describe("the collections of a document", () => {
  it("puts the document at the end of the collection that is chosen", async () => {
    const calls = open({ [`PUT ${routes.collectionItem}`]: () => undefined })

    fireEvent.change(await screen.findByLabelText("Collection"), {
      target: { value: collection.collection_id },
    })
    fireEvent.click(
      screen.getByRole("button", { name: "Put into the collection" })
    )

    expect(
      await screen.findByText("The document is in the collection Reading.")
    ).toBeVisible()
    expect(calls.find(({ method }) => method === "PUT")).toMatchObject({
      path: routes.collectionItem,
      body: {},
    })
  })

  it("leads to the collections when there is none", async () => {
    open({ [routes.collections]: () => listOf([]) })
    expect(
      await screen.findByRole("link", { name: "Create a collection" })
    ).toHaveAttribute("href", "/collections")
  })
})
