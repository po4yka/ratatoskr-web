import { screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"
import {
  ANALYSIS,
  block,
  partOf,
  renderLibrary,
  routes,
} from "@/test/library-fixtures"

async function show(...blocks: ReturnType<typeof block>[]) {
  renderLibrary(`/documents/${ANALYSIS}`, {
    [routes.document]: () => partOf(blocks),
  })
  return within(await screen.findByRole("article"))
}
const part = (fields: Record<string, unknown> & { kind: string }) =>
  block("cut", { continues: true, ...fields })

beforeEach(() => localStorage.clear())

describe("the blocks of a document", () => {
  it("puts its headings below those of the page", async () => {
    const article = await show(
      block("h1", { kind: "heading", level: 1, text: "Top" }),
      block("h9", { kind: "heading", level: 9, text: "Deep" })
    )

    expect(
      article.getByRole("heading", { level: 3, name: "Top" })
    ).toBeInTheDocument()
    expect(
      article.getByRole("heading", { level: 6, name: "Deep" })
    ).toBeInTheDocument()
  })

  it("keeps the source text of code, and shows its language as text", async () => {
    const article = await show(
      part({ kind: "code", language: "<script>", text: "if x:\n" }),
      block("cut", { kind: "code", language: "<script>", text: "\ty()" })
    )

    const code = article.getByText(/if x:/)
    expect(code.textContent).toBe("if x:\n\ty()")
    expect(article.getByText("<script>")).toBeInTheDocument()
    expect(code.closest("[class*=script], [data-language]")).toBeNull()
  })

  it("nests the items of a list, also across a cut", async () => {
    const article = await show(
      part({
        kind: "list",
        ordered: true,
        items: [
          { depth: 0, text: "first" },
          { depth: 1, text: "inner" },
        ],
      }),
      block("cut", {
        kind: "list",
        ordered: true,
        items: [
          { depth: 7, text: "deep" },
          { depth: 0, text: "second" },
        ],
      })
    )

    const top = article.getAllByRole("list")[0]
    expect(top.tagName).toBe("OL")
    expect(top.children).toHaveLength(2)
    const inner = within(top.children[0] as HTMLElement).getAllByRole("list")
    expect(inner[0].tagName).toBe("UL")
    expect(inner[0]).toHaveTextContent("innerdeep")
  })

  it("shows a table with its header once", async () => {
    const header = ["Name", "Value"]
    const article = await show(
      part({ kind: "table", header, rows: [["a", "1"]] }),
      block("cut", { kind: "table", header, rows: [["b", ""]] })
    )

    expect(article.getAllByRole("columnheader")).toHaveLength(2)
    expect(article.getAllByRole("row")).toHaveLength(3)
  })

  it("says that a table has no rows", async () => {
    const article = await show(
      block("t", { kind: "table", header: ["Name"], rows: [] })
    )

    expect(article.getByText("The table has no rows.")).toBeInTheDocument()
  })

  it("shows Markdown, a message and an unknown kind as text", async () => {
    const article = await show(
      block("m", { kind: "markdown", text: "# Hi <b>there</b>" }),
      block("s", { kind: "message", role: "assistant", text: "An answer" }),
      block("u", { kind: "diagram", text: "a -> b" }),
      block("e", { kind: "video" })
    )

    expect(article.getByText("# Hi <b>there</b>")).toBeInTheDocument()
    expect(article.getByText("Assistant")).toBeInTheDocument()
    expect(article.getByText("a -> b")).toBeInTheDocument()
    expect(
      article.getAllByText(/cannot show this kind of block/i)
    ).toHaveLength(1)
  })

  it("says where the analysis stopped reading", async () => {
    const outside = (id: string) =>
      block(id, { kind: "paragraph", text: id, in_context: false })
    const article = await show(
      block("a", { kind: "paragraph", text: "a" }),
      outside("b"),
      outside("c")
    )

    const note = article.getByText(/analysis did not see the text from here/i)
    expect(note.nextElementSibling).toHaveTextContent("b")
  })

  it("says that the document has no text", async () => {
    const article = await show()
    expect(article.getByText(/has no text/i)).toBeInTheDocument()
  })
})
