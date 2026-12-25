import { fireEvent, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  analysisOf,
  artifact,
  claude,
  conversation,
  imports,
  project,
  renderClaude,
  version,
  versions,
} from "@/test/claude-fixtures"
import { ANALYSIS } from "@/test/library-fixtures"

describe("the projects of Claude", () => {
  it("lists them, and a project shows its instructions and its analysis", async () => {
    renderClaude("/projects", {
      [analysisOf("ai_archive_project", project.source_id)]: () => ({
        analysis_id: ANALYSIS,
        analyzed_at: "2026-10-03T08:00:00Z",
      }),
    })
    fireEvent.click(await screen.findByRole("link", { name: "Garden" }))

    expect(
      await screen.findByRole("heading", { level: 1, name: "Garden" })
    ).toBeInTheDocument()
    expect(screen.getByText("Answer like a gardener.")).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "Its conversations" })
    ).toHaveAttribute("href", `/archives/claude?project=${project.source_id}`)
    expect(
      await screen.findByRole("link", { name: "Open the analysis" })
    ).toHaveAttribute("href", `/documents/${ANALYSIS}`)
  })

  it("says that a project has no instructions", async () => {
    renderClaude(`/projects/${project.source_id}`, {
      [claude.project]: () => ({ ...project, instructions: null }),
    })
    expect(
      await screen.findByText("The project has no instructions.")
    ).toBeInTheDocument()
  })
})

describe("the Artifacts of Claude", () => {
  const address = `/artifacts/${artifact.artifact_id}`

  it("lists those of one conversation", async () => {
    const calls = renderClaude(
      `/artifacts?conversation=${conversation.source_id}`
    )
    await screen.findByRole("link", { name: "Bed plan" })
    expect(calls.at(-1)?.query).toEqual({
      conversation_id: conversation.source_id,
    })
    expect(
      screen.getByRole("link", { name: "Show all Artifacts" })
    ).toHaveAttribute("href", "/archives/claude/artifacts")
  })

  it("shows the newest version as text, and all versions", async () => {
    const page = "<script>document.title = 'x'</script><h1>Bed</h1>"
    renderClaude(address, {
      [claude.version]: () => ({
        ...version,
        media_type: "text/html",
        text: page,
      }),
    })
    expect(await screen.findByText(page)).toBeInTheDocument()
    expect(document.querySelector("iframe, main script")).toBeNull()
    const list = within(screen.getByRole("list", { name: "Versions" }))
    expect(list.getByRole("link", { name: "Version 2" })).toHaveAttribute(
      "aria-current",
      "true"
    )
    expect(list.getByRole("link", { name: "Version 1" })).toBeInTheDocument()
  })

  it("opens another version by its address", async () => {
    const [, first] = versions.items
    renderClaude(`${address}?version=${first.version_id}`, {
      [`${claude.versions}/${first.version_id}`]: () => ({
        ...first,
        text: "# Bed\n",
        next_cursor: null,
      }),
    })
    expect(await screen.findByText("# Bed")).toBeInTheDocument()
  })

  it.each([
    [{ text: null, size_bytes: null }, /has no text for this version/i],
    [{ text: null }, /stored bytes are not text/i],
  ])("explains a version without text: %j", async (fields, text) => {
    renderClaude(address, {
      [claude.version]: () => ({ ...version, ...fields }),
    })
    expect(await screen.findByText(text)).toBeInTheDocument()
  })
})

describe("the imports of Claude", () => {
  const [example] = imports.items
  const completeness = example.completeness!
  const open = (changes: object) =>
    renderClaude("/imports", {
      [claude.imports]: () => ({
        items: [{ ...example, ...changes }],
        next_cursor: null,
      }),
    })

  it("says what an import lacks", async () => {
    renderClaude("/imports")
    expect(await screen.findByText("Partly imported")).toBeInTheDocument()
    expect(
      screen.getByText("Not everything of the export was understood.")
    ).toBeInTheDocument()
    expect(screen.getByText(/part-2\.zip/)).toBeInTheDocument()
    expect(screen.getByText(/parts unconfirmed/)).toBeInTheDocument()
    expect(screen.getByText("messages: 4")).toBeInTheDocument()
    expect(screen.queryByText(/unknown files/)).toBeNull()
  })

  it("calls an import complete only when the report says so", async () => {
    open({
      state: "completed",
      completeness: {
        ...completeness,
        status: "complete",
        warnings: [],
        unconfirmed_part_names: [],
      },
    })
    expect(
      await screen.findByText("The export was read completely.")
    ).toBeInTheDocument()
  })

  it("has no report yet while an import runs", async () => {
    open({ state: "pending", completeness: null, finished_at: null })
    expect(await screen.findByText("The import runs")).toBeInTheDocument()
    expect(screen.getByText("There is no report yet.")).toBeInTheDocument()
  })

  it("shows values that it does not know as they are", async () => {
    open({
      state: "paused",
      completeness: { ...completeness, status: "half_read" },
    })
    expect(await screen.findByText("paused")).toBeInTheDocument()
    expect(screen.getByText(/half_read/)).toBeInTheDocument()
  })
})
