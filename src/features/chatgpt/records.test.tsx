import { screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  chatgpt,
  conversation,
  imports,
  project,
  renderChatGpt,
} from "@/test/chatgpt-fixtures"
import { capabilitiesWith } from "@/test/github-fixtures"
import { failing } from "@/test/library-fixtures"

const none = () => ({ items: [], next_cursor: null })

describe("the lists of the ChatGPT archive", () => {
  it("has conversations, projects and imports, and no Artifacts", async () => {
    renderChatGpt("")
    expect(await screen.findByRole("link", { name: "Soil" })).toHaveAttribute(
      "href",
      `/archives/chatgpt/conversations/${conversation.source_id}`
    )
    const views = within(
      screen.getByRole("navigation", { name: "ChatGPT archive" })
    )
    expect(
      views.getAllByRole("link").map((link) => link.getAttribute("href"))
    ).toEqual([
      "/archives/chatgpt",
      "/archives/chatgpt/projects",
      "/archives/chatgpt/imports",
    ])
  })

  it("knows no page for Artifacts", async () => {
    renderChatGpt("/artifacts")
    expect(
      await screen.findByRole("heading", {
        name: "No such page in the ChatGPT archive",
      })
    ).toBeInTheDocument()
  })

  it("says who brings the archive when there is none", async () => {
    renderChatGpt("", { [chatgpt.conversations]: none })
    expect(
      await screen.findByText(/brings the exports of ChatGPT/)
    ).toBeInTheDocument()
  })

  it("offers no choice of a project when there is none", async () => {
    renderChatGpt("", { [chatgpt.projects]: none })
    await screen.findByRole("link", { name: "Soil" })
    expect(screen.queryByLabelText("Project")).toBeNull()
  })

  it("says why there is no project", async () => {
    renderChatGpt("/projects", { [chatgpt.projects]: none })
    expect(
      await screen.findByText(
        "An export of ChatGPT has no list of projects, so there is nothing to show here."
      )
    ).toBeInTheDocument()
  })

  it("shows a project with its instructions", async () => {
    renderChatGpt(`/projects/${project.source_id}`)
    expect(
      await screen.findByRole("heading", { level: 1, name: project.title! })
    ).toBeInTheDocument()
    expect(screen.getByText(/Preserve evidence\./)).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(/knowledge document|claude/i)
  })
})

describe("the imports of the ChatGPT archive", () => {
  const rows = async () =>
    (
      await within(
        await screen.findByRole("list", { name: "Imports" })
      ).findAllByRole("heading")
    ).map((heading) => within(heading.closest("li")!))
  const SAME = "This archive was imported more than once."

  it("shows the report", async () => {
    renderChatGpt("/imports")
    const [first] = await rows()
    expect(first.getByText("Partly imported")).toBeInTheDocument()
    expect(first.getByText(/Export of ChatGPT/)).toBeInTheDocument()
    expect(first.getByText("Warnings: missing file.")).toBeInTheDocument()
    expect(screen.queryByText(SAME)).toBeNull()
  })

  it("says that two entries are runs of one archive", async () => {
    const [first, second] = imports.items
    renderChatGpt("/imports", {
      [chatgpt.imports]: () => ({
        items: [
          first,
          { ...first, import_id: "again", completeness: null },
          second,
        ],
        next_cursor: null,
      }),
    })
    const [one, two, other] = await rows()
    expect(one.getByText(SAME)).toBeInTheDocument()
    expect(two.getByText(SAME)).toBeInTheDocument()
    expect(other.queryByText(SAME)).toBeNull()
  })
})

describe("a deployment and its ChatGPT Archive", () => {
  it("does not offer the pages without the service", async () => {
    renderChatGpt("", {
      "GET /v1/capabilities": () => capabilitiesWith("claude"),
    })
    expect(
      await screen.findByText(/not available in this deployment/i)
    ).toBeInTheDocument()
  })

  it("says that the service does not answer", async () => {
    renderChatGpt("", {
      [chatgpt.conversations]: failing({ kind: "terminal", status: 503 }),
    })
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "ChatGPT Archive does not answer now."
    )
  })
})
