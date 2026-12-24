import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import {
  failing,
  listOf,
  nameTaken,
  renderLibrary,
  routes,
  tag,
  type Answers,
} from "@/test/library-fixtures"

const open = (answers?: Answers) => renderLibrary("/tags", answers)
const row = async () =>
  within((await screen.findByRole("link", { name: tag.name })).closest("li")!)
const writes = (calls: GatewayRequest[]) =>
  calls
    .filter(({ method = "GET" }) => method !== "GET")
    .map(({ method, path, body }) => ({ method, path, body }))

async function create(name: string) {
  const field = await screen.findByLabelText("New tag")
  fireEvent.change(field, { target: { value: name } })
  fireEvent.click(screen.getByRole("button", { name: "Create the tag" }))
}

describe("the tags page", () => {
  it("lists the tags, and each leads to its documents", async () => {
    open()

    const link = await screen.findByRole("link", { name: tag.name })
    expect(link).toHaveAttribute("href", `/?tag=${tag.tag_id}`)
    expect((await row()).getByText("3 documents")).toBeInTheDocument()
  })

  it("asks for the page of the address", async () => {
    const calls = renderLibrary("/tags?page=2", {
      [routes.tags]: () => listOf([tag], true),
    })
    await screen.findByRole("link", { name: tag.name })

    expect(calls).toContainEqual(
      expect.objectContaining({ query: { limit: 25, offset: 25 } })
    )
    fireEvent.click(screen.getByRole("button", { name: "Next" }))
    await waitFor(() => expect(window.location.search).toBe("?page=3"))
  })

  it("says that there is no tag, which is not a failure", async () => {
    open({ [routes.tags]: () => listOf([]) })
    expect(await screen.findByText("You have no tag.")).toBeInTheDocument()
  })

  it("says why the list is missing and reads it again", async () => {
    let works = false
    open({
      [routes.tags]: () =>
        works ? listOf([tag]) : failing({ kind: "terminal", status: 503 })(),
    })

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /library does not answer/i
    )
    expect(screen.queryByText("You have no tag.")).not.toBeInTheDocument()
    works = true
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(await row()).toBeTruthy()
  })
})

describe("changing the tags", () => {
  it("creates a tag from the trimmed name", async () => {
    const calls = open({
      [routes.createTag]: () => ({ tag_id: "new", name: "Law" }),
    })

    await create("  Law ")

    expect(await screen.findByText("The tag Law is created.")).toBeVisible()
    expect(writes(calls)).toEqual([
      { method: "POST", path: "/v1/library/tags", body: { name: "Law" } },
    ])
    expect(screen.getByLabelText("New tag")).toHaveValue("")
  })

  it("uses the tag that is there when a repeat finds the name taken", async () => {
    open({ [routes.createTag]: failing(nameTaken) })

    await create("EVIDENCE")

    expect(
      await screen.findByText("You already have the tag Evidence.")
    ).toBeVisible()
  })

  it("keeps the name when it is not known whether the tag exists", async () => {
    open({ [routes.createTag]: failing({ kind: "offline" }) })

    await create("Law")

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /not known whether the tag was created/i
    )
    expect(screen.getByLabelText("New tag")).toHaveValue("Law")
  })

  it("renames a tag in its row", async () => {
    let name = tag.name
    const calls = open({
      [routes.tags]: () => listOf([{ ...tag, name }]),
      [`PATCH ${routes.tag}`]: ({ body }) => {
        name = (body as { name: string }).name
      },
    })

    fireEvent.click(
      (await row()).getByRole("button", { name: "Rename Evidence" })
    )
    const field = screen.getByLabelText("New name of Evidence")
    expect(field).toHaveFocus()
    fireEvent.change(field, { target: { value: "Proof" } })
    fireEvent.click(screen.getByRole("button", { name: "Save the name" }))

    expect(await screen.findByRole("link", { name: "Proof" })).toBeVisible()
    expect(writes(calls)).toEqual([
      { method: "PATCH", path: routes.tag, body: { name: "Proof" } },
    ])
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Rename Proof" })).toHaveFocus()
    )
  })

  it("does not merge a tag into another one by its name", async () => {
    open({ [`PATCH ${routes.tag}`]: failing(nameTaken) })

    fireEvent.click(
      (await row()).getByRole("button", { name: "Rename Evidence" })
    )
    fireEvent.click(screen.getByRole("button", { name: "Save the name" }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You already have a tag with this name."
    )
  })

  it("asks before it deletes a tag and says what stays", async () => {
    let tags = [tag]
    const calls = open({
      [routes.tags]: () => listOf(tags),
      [`DELETE ${routes.tag}`]: () => {
        tags = []
      },
    })

    fireEvent.click(
      (await row()).getByRole("button", { name: "Delete Evidence" })
    )
    const dialog = await screen.findByRole("alertdialog")
    expect(dialog).toHaveTextContent(/from 3 documents.*documents stay/i)
    expect(writes(calls)).toEqual([])
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Delete the tag" })
    )

    expect(
      await screen.findByText("The tag Evidence is deleted.")
    ).toBeVisible()
    expect(await screen.findByText("You have no tag.")).toBeInTheDocument()
  })
})
