import { fireEvent, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  chatgpt,
  conversation,
  messages,
  renderChatGpt,
} from "@/test/chatgpt-fixtures"
import { ANALYSIS, type Answers } from "@/test/library-fixtures"

const [question, , , , loam, clay] = messages.items
const SHOW = "Open the branch of ChatGPT"

const open = (answers: Answers = {}) =>
  renderChatGpt(`/conversations/${conversation.source_id}`, answers)
const current = (id: string | null) => ({
  [chatgpt.conversation]: () => ({ ...conversation, current_message_id: id }),
})
const list = async () =>
  within(await screen.findByRole("list", { name: "Messages" }))
/** The first page has all but the message that ChatGPT showed. */
const pages = {
  [chatgpt.messages]: ({ query }: { query?: Record<string, unknown> }) =>
    query?.cursor === undefined
      ? { items: messages.items.slice(0, 5), next_cursor: "next" }
      : { items: messages.items.slice(5), next_cursor: null },
}

describe("the branch that ChatGPT showed", () => {
  it("opens it, and not the newest alternative", async () => {
    open(current(loam.message_id))
    const here = await list()
    expect(here.getByText("Loam.")).toBeInTheDocument()
    expect(here.queryByText("Clay works too.")).toBeNull()
    expect(here.getByText("Alternative 1 of 2")).toBeInTheDocument()
    expect(
      screen.getByText("This is the branch that ChatGPT showed.")
    ).toBeInTheDocument()
  })

  it("leads back to it after another choice, and keeps the focus", async () => {
    open(current(loam.message_id))
    const here = await list()
    fireEvent.click(here.getByRole("button", { name: "Next alternative" }))
    expect(here.getByText("Clay works too.")).toBeInTheDocument()
    expect(
      screen.getByText("ChatGPT showed another branch.")
    ).toBeInTheDocument()

    const back = screen.getByRole("button", { name: SHOW })
    back.focus()
    fireEvent.click(back)
    expect(here.getByText("Loam.")).toBeInTheDocument()
    expect(back).toHaveFocus()
    expect(back).toHaveAttribute("aria-disabled", "true")
  })

  it("does not move the reader when it arrives later", async () => {
    open(pages)
    const here = await list()
    expect(here.getByText("Loam.")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Load more" }))

    expect(
      await screen.findByText("ChatGPT showed another branch.")
    ).toBeInTheDocument()
    expect(here.getByText("Loam.")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: SHOW }))
    expect(here.getByText("Clay works too.")).toBeInTheDocument()
  })

  it("says at a fork that it is not loaded yet", async () => {
    open({
      ...current("later"),
      [chatgpt.messages]: () => ({ ...messages, next_cursor: "next" }),
    })
    const here = await list()
    expect(
      screen.getByText("The branch that ChatGPT showed is not loaded yet.")
    ).toBeInTheDocument()
    expect(here.getByText("Clay works too.")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: SHOW })).toBeNull()
  })

  it.each([[null], ["never-listed"]])(
    "takes the newest alternative when the export names %s",
    async (id) => {
      open(current(id))
      const here = await list()
      expect(here.getByText("Clay works too.")).toBeInTheDocument()
      expect(screen.queryByText(/ChatGPT showed/)).toBeNull()
    }
  )

  it("says nothing about branches when there is only one", async () => {
    open({
      ...current(loam.message_id),
      [chatgpt.messages]: () => ({
        items: messages.items.slice(0, 5),
        next_cursor: null,
      }),
    })
    await list()
    expect(screen.queryByText(/showed|another branch/)).toBeNull()
  })
})

describe("one conversation of ChatGPT", () => {
  it("has the analysis, and nothing that only Claude has", async () => {
    open({
      [`GET /v1/library/sources/ai_archive_conversation/${conversation.source_id}/analysis`]:
        () => ({
          analysis_id: ANALYSIS,
          analyzed_at: "2026-11-03T08:00:00Z",
          title: null,
        }),
    })
    expect(
      await screen.findByRole("link", { name: "Open the analysis" })
    ).toHaveAttribute("href", `/documents/${ANALYSIS}`)
    expect(document.body).not.toHaveTextContent(
      /claude|artifact|latest export|knowledge document/i
    )
  })

  it("opens only the text, and folds the rest under kind and name", async () => {
    open()
    const here = await list()
    expect(here.getByText("Which soil suits <roses>?")).toBeInTheDocument()
    for (const name of [
      "Attachment: soil.txt",
      "Thinking",
      "Tool call: python",
      "Tool result: python",
    ])
      expect(here.getByText(name).closest("details")).not.toHaveAttribute(
        "open"
      )
    expect(here.getAllByText("ChatGPT")).not.toHaveLength(0)
  })

  it("says that an attachment is not the content of the file", async () => {
    open()
    const file = (await list()).getByText("Attachment: soil.txt")
    expect(
      within(file.closest("details")!).getByText(
        "What the export says about the file, not what is in it."
      )
    ).toBeInTheDocument()
  })

  it("names the standing instructions, and shows an unknown kind as it is", async () => {
    const [part] = clay.parts
    open({
      [chatgpt.messages]: () => ({
        items: [
          {
            ...question,
            part_count: 2,
            parts: [
              { ...part, kind: "context" },
              { ...part, index: 1, kind: "hologram" },
            ],
          },
        ],
        next_cursor: null,
      }),
    })
    const here = await list()
    expect(here.getByText("Standing instructions")).toBeInTheDocument()
    expect(here.getByText("hologram")).toBeInTheDocument()
  })

  it("shows a page of a JSON value as the text that it is", async () => {
    const [part] = clay.parts
    const text = '{"thoughts": [{"content": "Roses li'
    open({
      [chatgpt.messages]: () => ({
        items: [
          {
            ...question,
            parts: [
              {
                ...part,
                kind: "thinking",
                format: "json",
                text,
                next_cursor: "c",
              },
            ],
          },
        ],
        next_cursor: null,
      }),
    })
    expect((await list()).getByText(text)).toBeInTheDocument()
  })
})
