import { fireEvent, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  analysisOf,
  claude,
  conversation,
  messages,
  partRoute,
  project,
  renderClaude,
} from "@/test/claude-fixtures"
import { ANALYSIS, failing, type Answers } from "@/test/library-fixtures"

const [question, loam] = messages.items
const open = (answers: Answers = {}) =>
  renderClaude(`/conversations/${conversation.source_id}`, answers)
const list = async () =>
  within(await screen.findByRole("list", { name: "Messages" }))
const only = (message: object) => ({
  [claude.messages]: () => ({
    items: [{ ...question, ...message }],
    next_cursor: null,
  }),
})
const [part] = question.parts

describe("one conversation of Claude", () => {
  it("shows its facts, its project and its analysis", async () => {
    open({
      [analysisOf("ai_archive_conversation", conversation.source_id)]: () => ({
        analysis_id: ANALYSIS,
        analyzed_at: "2026-10-03T08:00:00Z",
        title: null,
      }),
    })
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Conversation c-soil",
      })
    ).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Its project" })).toHaveAttribute(
      "href",
      `/archives/claude/projects/${project.source_id}`
    )
    expect(
      await screen.findByRole("link", { name: "Open the analysis" })
    ).toHaveAttribute("href", `/documents/${ANALYSIS}`)
  })

  it("shows one branch at a time, and the way to the other", async () => {
    open()
    const here = await list()
    expect(here.getByText("Clay works too.")).toBeInTheDocument()
    expect(here.queryByText("Loam. Here is a plan.")).toBeNull()
    expect(here.getByText("Alternative 2 of 2")).toBeInTheDocument()
    expect(
      screen.getByText("1 loaded message is in another branch.")
    ).toBeInTheDocument()

    const previous = here.getByRole("button", { name: "Previous alternative" })
    previous.focus()
    fireEvent.click(previous)

    expect(here.getByText("Loam. Here is a plan.")).toBeInTheDocument()
    expect(here.queryByText("Clay works too.")).toBeNull()
    expect(previous).toHaveFocus()
  })

  it("shows the text of others as text", async () => {
    open()
    expect(
      (await list()).getByText("Which soil suits <roses>?")
    ).toBeInTheDocument()
  })

  it("folds what is not said to the reader, with its kind and name", async () => {
    open()
    const summary = (await list()).getByText("Tool call: artifacts")
    expect(summary.closest("details")).not.toHaveAttribute("open")
    expect(screen.getByText("Attachment: soil.txt")).toBeInTheDocument()
  })

  it("shows a kind and a role that it does not know as they are", async () => {
    open(only({ role: "oracle", parts: [{ ...part, kind: "hologram" }] }))
    const here = await list()
    expect(here.getByText("oracle")).toBeInTheDocument()
    expect(here.getByText("hologram")).toBeInTheDocument()
  })

  it("keeps the branch of the reader when more messages come", async () => {
    open({
      [claude.messages]: ({ query }) =>
        query?.cursor === undefined
          ? { items: [question, loam], next_cursor: "next" }
          : { items: [messages.items[2]], next_cursor: null },
    })
    const here = await list()
    expect(here.getByText("Loam. Here is a plan.")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Load more" }))

    expect(await here.findByText("Alternative 1 of 2")).toBeInTheDocument()
    expect(here.getByText("Loam. Here is a plan.")).toBeInTheDocument()
  })

  it("says that there is no such conversation", async () => {
    open({ [claude.conversation]: failing({ kind: "not-found", status: 404 }) })
    expect(
      await screen.findByRole("heading", { name: "No such conversation" })
    ).toBeInTheDocument()
  })
})

describe("the parts of a message", () => {
  const route = partRoute(question.message_id, 0)

  it("reads a long text page by page", async () => {
    const calls = open({
      ...only({ parts: [{ ...part, text: "One, ", next_cursor: "c1" }] }),
      [route]: () => ({ ...part, text: "two.", next_cursor: null }),
    })
    fireEvent.click(
      await screen.findByRole("button", { name: "Load more of this text" })
    )
    expect(await screen.findByText("One, two.")).toBeInTheDocument()
    expect(calls.at(-1)?.query).toEqual({ cursor: "c1" })
    expect(
      screen.queryByRole("button", { name: "Load more of this text" })
    ).toBeNull()
  })

  it("reads a text from its start when it has changed", async () => {
    open({
      ...only({ parts: [{ ...part, text: "Old, ", next_cursor: "c1" }] }),
      [route]: ({ query }) => {
        if (query?.cursor !== undefined)
          return failing({ kind: "invalid", status: 400 })()
        return { ...part, text: "New text.", next_cursor: null }
      },
    })
    fireEvent.click(
      await screen.findByRole("button", { name: "Load more of this text" })
    )
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }))
    expect(await screen.findByText("New text.")).toBeInTheDocument()
    expect(screen.queryByText(/Old/)).toBeNull()
  })

  it("reads the parts that did not fit the page", async () => {
    open({
      ...only({ part_count: 2, parts: [part] }),
      [partRoute(question.message_id, 1)]: () => ({
        ...part,
        index: 1,
        text: "The second part.",
      }),
    })
    fireEvent.click(
      await screen.findByRole("button", { name: "Load part 2 of 2" })
    )
    expect(await screen.findByText("The second part.")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /load part/i })).toBeNull()
  })

  it("says that the archive has no text for a part", async () => {
    open(only({ parts: [{ ...part, text: null }] }))
    expect(
      await screen.findByText("The archive has no text for this part.")
    ).toBeInTheDocument()
  })
})
