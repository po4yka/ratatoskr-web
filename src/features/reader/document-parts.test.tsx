import { fireEvent, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"
import {
  ANALYSIS,
  block,
  partOf,
  renderLibrary,
  routes,
  text,
  type Answers,
} from "@/test/library-fixtures"

const open = (answers?: Answers) =>
  renderLibrary(`/documents/${ANALYSIS}`, answers)

beforeEach(() => localStorage.clear())

describe("the parts of a document", () => {
  it("loads the next parts and joins a block that is cut", async () => {
    const calls = open({
      [routes.document]: ({ query }) =>
        query?.offset === 0
          ? partOf(
              [
                ...text,
                block("b3", {
                  kind: "paragraph",
                  text: "One ",
                  continues: true,
                }),
              ],
              4
            )
          : partOf([block("b3", { kind: "paragraph", text: "sentence." })]),
    })

    expect(await screen.findByText("One sentence.")).toBeInTheDocument()
    const parts = calls.filter(({ path }) => path.endsWith("/document"))
    expect(parts.map(({ query }) => query)).toEqual([
      { offset: 0 },
      { offset: 4 },
    ])
  })

  it("keeps the text it has when a part fails, and goes on from there", async () => {
    let online = false
    open({
      [routes.document]: ({ query }) => {
        if (query?.offset === 0) return partOf(text, 3)
        if (!online) throw { kind: "offline" }
        return partOf([block("b3", { kind: "paragraph", text: "The end." })])
      },
    })

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /rest of the document is missing/i
    )
    expect(screen.getByText("The source is named.")).toBeInTheDocument()

    online = true
    fireEvent.click(screen.getByRole("button", { name: "Load the rest" }))
    expect(await screen.findByText("The end.")).toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.getAllByText("The source is named.")).toHaveLength(1)
  })

  it("says that a cited passage is not loaded", async () => {
    open({
      [routes.document]: ({ query }) =>
        query?.offset === 0 ? partOf(text.slice(0, 2), 1) : partOf([], 1),
    })

    // The part does not move on, so the second key point has no way to go.
    const point = await screen.findByText("Show the gaps.")
    await screen.findByRole("button", { name: "Load the rest" })
    expect(point.closest("li")).toHaveTextContent(
      /a passage is in the part that is not loaded/i
    )
  })

  it("asks before it loads more than four parts", async () => {
    const calls = open({
      [routes.document]: ({ query }) => {
        const offset = Number(query?.offset)
        const one = block(`b${offset}`, {
          kind: "paragraph",
          text: `Part ${offset}`,
        })
        return partOf([one], offset < 5 ? offset + 1 : null)
      },
    })
    const parts = () => calls.filter(({ path }) => path.endsWith("/document"))

    const more = await screen.findByRole("button", { name: "Load the rest" })
    expect(parts()).toHaveLength(4)
    const absent = /a passage is in the part that is not loaded/i
    expect(screen.queryByText(absent)).not.toBeInTheDocument()
    fireEvent.click(more)

    expect(await screen.findByText("Part 5")).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Load the rest" })
    ).not.toBeInTheDocument()
  })

  it("does not ask again for a part that does not move on", async () => {
    const calls = open({ [routes.document]: () => partOf(text, 0) })

    expect(await screen.findByRole("alert")).toBeInTheDocument()
    expect(calls.filter(({ path }) => path.endsWith("/document"))).toHaveLength(
      1
    )
  })
})
