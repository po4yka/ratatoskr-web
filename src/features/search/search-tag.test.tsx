import { fireEvent, screen, waitFor } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import {
  failing,
  item,
  listOf,
  pageOf,
  renderLibrary,
  routes,
  tag,
} from "@/test/library-fixtures"

const { tag_id } = tag
const searches = (calls: GatewayRequest[]) =>
  calls
    .filter(({ path }) => path === "/v1/library/search")
    .map(({ query }) => query)

describe("the tag filter of the search", () => {
  it("limits the search to the tag that is chosen", async () => {
    const calls = renderLibrary("/?q=evidence")

    await screen.findByRole("option", { name: "Evidence" })
    fireEvent.change(screen.getByLabelText("Tag"), {
      target: { value: tag_id },
    })

    await waitFor(() =>
      expect(searches(calls).at(-1)).toEqual({
        q: "evidence",
        tag_id,
        limit: 25,
        offset: 0,
      })
    )
    expect(window.location.search).toBe(`?q=evidence&tag=${tag_id}`)
  })

  it("keeps a tag of the address that the list does not have", async () => {
    const calls = renderLibrary(`/?tag=${tag_id}`, {
      [routes.tags]: () => listOf([]),
    })
    await screen.findByRole("link", { name: item.title })

    expect(screen.getByLabelText("Tag")).toHaveValue(tag_id)
    expect(
      screen.getByRole("option", { name: "A tag not in this list" })
    ).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText("Tag"), { target: { value: "" } })
    await waitFor(() => expect(searches(calls)).toHaveLength(2))
    expect(window.location.search).toBe("")
  })

  it("leaves out what cannot be the id of a tag", async () => {
    const calls = renderLibrary("/?tag=evidence")
    await screen.findByRole("link", { name: item.title })
    expect(searches(calls)).toEqual([{ limit: 25, offset: 0 }])
  })

  it("does not call an archive empty behind a tag", async () => {
    renderLibrary(`/?tag=${tag_id}`, { [routes.search]: () => pageOf([]) })
    expect(await screen.findByText("No results")).toBeInTheDocument()
  })

  it("searches on when the tags could not load", async () => {
    renderLibrary("/", { [routes.tags]: failing({ kind: "offline" }) })

    expect(
      await screen.findByText("The tags could not load.")
    ).toBeInTheDocument()
    expect(
      await screen.findByRole("link", { name: item.title })
    ).toBeInTheDocument()
  })
})
