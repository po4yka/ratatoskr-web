import { fireEvent, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"
import {
  ANALYSIS,
  analysis,
  failing,
  renderLibrary,
  routes,
  type Answers,
} from "@/test/library-fixtures"

const PATH = `/documents/${ANALYSIS}`
const open = (answers?: Answers) => renderLibrary(PATH, answers)
const title = () =>
  screen.findByRole("heading", { level: 1, name: "Evidence at the boundary" })

beforeEach(() => localStorage.clear())

describe("the reader", () => {
  it("shows the analysis, where it comes from and the text", async () => {
    open()

    await title()
    expect(screen.getByText("A reader needs evidence.")).toBeInTheDocument()
    expect(screen.getByText("Show the source.")).toBeInTheDocument()
    const source = screen.getByRole("link", {
      name: "https://archive.example/evidence",
    })
    expect(source).toHaveAttribute("rel", "noopener noreferrer")
    expect(screen.getByText(/example-provider, example-model/)).toBeVisible()
    expect(await screen.findByText("The source is named.")).toBeInTheDocument()
  })

  it("leads from a key point to the passage that it stands on", async () => {
    open()
    await screen.findByText("The gaps are named.")

    fireEvent.click(
      screen.getByRole("button", { name: "Passage 1 of key point 2" })
    )

    expect(document.activeElement).toHaveTextContent("The gaps are named.")
  })

  it.each([undefined, null, "javascript:alert(1)", "not an address"])(
    "makes no link of the address %j",
    async (source_url) => {
      open({ [routes.analysis]: () => ({ ...analysis, source_url }) })

      await title()
      expect(screen.getByText(/no web address/i)).toBeInTheDocument()
      expect(document.querySelector("main dl a")).toBeNull()
    }
  )

  it("shows the summary and what limits the analysis of a post", async () => {
    open({
      [routes.analysis]: () => ({
        ...analysis,
        family: "social",
        contract_version: "social_analysis_v1",
        result: {
          summary: "A post about tests.",
          topics: ["testing"],
          evidence_excerpt: "Tests first.",
          confidence: "limited",
        },
        citations: [{ path: "/evidence_excerpt", block_id: "b1" }],
      }),
    })

    expect(await screen.findByText("A post about tests.")).toBeInTheDocument()
    expect(screen.getByText("testing")).toBeInTheDocument()
    expect(screen.getByText("Tests first.")).toBeInTheDocument()
    expect(screen.getByText(/leaves much uncertain/i)).toBeInTheDocument()
  })

  it("says so when it does not know the form of an analysis", async () => {
    open({
      [routes.analysis]: () => ({
        ...analysis,
        contract_version: "article_v9",
        result: { other: 1 },
      }),
    })

    expect(await screen.findByText(/cannot show this analysis/i)).toBeVisible()
    expect(await screen.findByText("The source is named.")).toBeVisible()
  })

  it.each([
    ["not-found", 404],
    ["invalid", 400],
  ])("has no document for the answer %s", async (kind, status) => {
    open({ [routes.analysis]: failing({ kind, status }) })

    expect(
      await screen.findByRole("heading", { name: /no such document/i })
    ).toBeInTheDocument()
  })

  it("explains another failure and tries again", async () => {
    let online = false
    open({
      [routes.analysis]: () => {
        if (!online) throw { kind: "offline" }
        return analysis
      },
    })

    expect(await screen.findByRole("alert")).toHaveTextContent(/offline/i)
    online = true
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(await title()).toBeInTheDocument()
  })
})

describe("the read state", () => {
  it("stores what the user says and shows what the server stored", async () => {
    const calls = open()

    fireEvent.click(await screen.findByRole("button", { name: "Mark as read" }))

    expect(await screen.findByText("Marked as read.")).toBeInTheDocument()
    expect(calls.find(({ method }) => method === "PUT")?.body).toEqual({
      read_state: "read",
    })
    expect(
      screen.queryByRole("button", { name: "Mark as read" })
    ).not.toBeInTheDocument()
  })

  it("starts from the state that the server knows", async () => {
    open({ [routes.analysis]: () => ({ ...analysis, read_state: "read" }) })

    expect(
      await screen.findByRole("button", { name: "Mark as unread" })
    ).toBeInTheDocument()
    expect(screen.getByText("Read")).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Mark as read" })
    ).not.toBeInTheDocument()
  })

  it("does not claim a change that the server did not confirm", async () => {
    open({ [routes.readState]: failing({ kind: "offline" }) })

    fireEvent.click(await screen.findByRole("button", { name: "Mark as read" }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /not known whether the read state was changed/i
    )
    expect(screen.queryByText("Marked as read.")).not.toBeInTheDocument()
  })

  it("is not offered without its capability", async () => {
    open({
      "GET /v1/capabilities": () => ({
        capabilities: ["library.search"],
        services: [],
      }),
    })

    await title()
    await waitFor(() =>
      expect(screen.getByText(/does not store what you read/i)).toBeVisible()
    )
    expect(
      screen.queryByRole("button", { name: "Mark as read" })
    ).not.toBeInTheDocument()
  })
})
