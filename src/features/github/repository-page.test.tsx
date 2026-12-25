import { screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { components } from "@/api/generated/schema"
import {
  capabilitiesWith,
  github,
  renderGithub,
  repository,
} from "@/test/github-fixtures"
import { ANALYSIS, failing, type Answers } from "@/test/library-fixtures"

type Repository = components["schemas"]["GithubRepository"]
const missing = failing({ kind: "not-found", status: 404 })
const open = (changes: Partial<Repository> = {}, answers: Answers = {}) =>
  renderGithub(`/github/${repository.id}`, {
    [github.repository]: () => ({ ...repository, ...changes }),
    [github.analysis]: () => ({
      analysis_id: ANALYSIS,
      analyzed_at: "2026-07-01T09:01:00Z",
      title: "Widgets",
    }),
    ...answers,
  })

describe("one repository", () => {
  it("shows its facts and the way to its analysis", async () => {
    open()

    expect(
      await screen.findByRole("heading", { level: 1, name: "acme/widget-1" })
    ).toBeInTheDocument()
    expect(screen.getByText("Rust")).toBeInTheDocument()
    expect(screen.getByText("321")).toBeInTheDocument()
    expect(
      await screen.findByRole("link", { name: "Open the analysis" })
    ).toHaveAttribute("href", `/documents/${ANALYSIS}`)
    expect(screen.queryByRole("button", { name: /^(star|track)/i })).toBeNull()
  })

  it("asks for the analysis with the identity of the source", async () => {
    const calls = open({ source_id: "018f0000-0000-7000-8000-0000000000aa" })
    await screen.findByText(/no analysis of this source/i)
    expect(calls.map(({ path }) => path)).toContain(
      "/v1/library/sources/repository/018f0000-0000-7000-8000-0000000000aa/analysis"
    )
  })

  it.each([
    [{ status: "queued" }, /request waits/i],
    [{ status: "pending" }, /request runs/i],
    [{ status: "failed", failure_code: "no_readme" }, /failed.*no_readme/i],
    [{ status: "postponed" }, /postponed/],
  ])("shows the state of the request %j", async (state, text) => {
    open(
      { analysis: { ...repository.analysis!, ...state } },
      { [github.analysis]: missing }
    )
    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(
      await screen.findByText(/no analysis of this source/i)
    ).toBeInTheDocument()
  })

  it("says that nobody asked for an analysis", async () => {
    open({ analysis: null }, { [github.analysis]: missing })
    expect(
      await screen.findByText("No analysis was requested.")
    ).toBeInTheDocument()
  })

  it("tells a library that does not answer from a missing analysis", async () => {
    open({}, { [github.analysis]: failing({ kind: "terminal", status: 503 }) })
    expect(
      await screen.findByText(/library does not answer/i)
    ).toBeInTheDocument()
    expect(screen.queryByText(/no analysis of this source/i)).toBeNull()
  })

  it("does not look for an analysis without a library", async () => {
    const calls = open(
      {},
      {
        "GET /v1/capabilities": () => ({
          ...capabilitiesWith("github"),
          capabilities: [],
        }),
      }
    )
    await screen.findByRole("heading", { level: 1, name: "acme/widget-1" })
    expect(screen.getByText(/library is not available/i)).toBeInTheDocument()
    expect(calls.some(({ path }) => path.includes("/sources/"))).toBe(false)
  })

  it.each([
    { kind: "not-found", status: 404 },
    { kind: "invalid", status: 400 },
  ])("says that there is no such repository after %j", async (failure) => {
    open({}, { [github.repository]: failing(failure) })
    expect(
      await screen.findByRole("heading", { name: "No such repository" })
    ).toBeInTheDocument()
  })
})
