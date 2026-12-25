import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import {
  claude,
  conversation,
  conversations,
  project,
  renderClaude,
} from "@/test/claude-fixtures"
import { capabilitiesWith } from "@/test/github-fixtures"
import { failing } from "@/test/library-fixtures"

const link = (name: string) => screen.findByRole("link", { name })
const queries = (calls: GatewayRequest[]) =>
  calls
    .filter(({ path }) => path === "/v1/claude/conversations")
    .map(({ query }) => query)

describe("the conversations of Claude", () => {
  it("lists them with their way", async () => {
    renderClaude("")
    expect(await link("Conversation c-soil")).toHaveAttribute(
      "href",
      `/archives/claude/conversations/${conversation.source_id}`
    )
    const views = within(
      screen.getByRole("navigation", { name: "Claude archive" })
    )
    for (const [name, view] of [
      ["Projects", "projects"],
      ["Artifacts", "artifacts"],
      ["Imports", "imports"],
    ])
      expect(views.getByRole("link", { name })).toHaveAttribute(
        "href",
        `/archives/claude/${view}`
      )
  })

  it("filters by the project, and the address keeps it", async () => {
    const calls = renderClaude("")
    await screen.findByRole("option", { name: "Garden" })
    fireEvent.change(screen.getByLabelText("Project"), {
      target: { value: project.source_id },
    })
    await waitFor(() =>
      expect(queries(calls).at(-1)).toEqual({ project_id: project.source_id })
    )
    expect(window.location.search).toBe(`?project=${project.source_id}`)
  })

  it("names a conversation without a title, and a state that is not present", async () => {
    const [first] = conversations.items
    renderClaude("", {
      [claude.conversations]: () => ({
        items: [
          { ...first, title: null, upstream_state: "explicitly_deleted" },
          { ...first, source_id: "x", upstream_state: "frozen_by_moon" },
        ],
        next_cursor: null,
      }),
    })
    expect(await link("Untitled conversation")).toBeInTheDocument()
    expect(screen.getByText(/deleted at claude/i)).toBeInTheDocument()
    expect(screen.getByText(/frozen_by_moon/)).toBeInTheDocument()
  })

  it("says who brings the archive when there is none", async () => {
    renderClaude("", {
      [claude.conversations]: () => ({ items: [], next_cursor: null }),
    })
    expect(await screen.findByText(/export agent/i)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /import|upload/i })).toBeNull()
  })
})

describe("a deployment and its Claude Archive", () => {
  it("does not offer the pages without the service", async () => {
    const calls = renderClaude("", {
      "GET /v1/capabilities": () => capabilitiesWith("github"),
    })
    await screen.findByText(/not available in this deployment/i)
    expect(queries(calls)).toEqual([])
  })

  it("says that the service does not answer", async () => {
    renderClaude("", {
      [claude.conversations]: failing({ kind: "terminal", status: 503 }),
    })
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Claude Archive does not answer now."
    )
  })

  it("knows no other view", async () => {
    renderClaude("/dreams")
    expect(
      await screen.findByRole("heading", { level: 1, name: /no such page/i })
    ).toBeInTheDocument()
  })
})
