import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import {
  ANALYSIS,
  analysis,
  renderLibrary,
  routes,
  type Answers,
} from "@/test/library-fixtures"

const OPERATION = "018f0000-0000-7000-8000-00000000e001"
const ITEM = `/v1/library/items/${ANALYSIS}`
const REMOVE = `DELETE ${ITEM}`
const REPEAT = `POST ${ITEM}/reanalysis`
const operation = (changes: object) => () => ({
  operation_id: OPERATION,
  kind: "library.item.delete",
  status: "running",
  item_removed: false,
  retryable: false,
  cancellable: false,
  accepted_at: "2026-12-25T00:00:00Z",
  status_changed_at: "2026-12-25T00:00:00Z",
  ...changes,
})
const accepted = () => ({ operation_id: OPERATION, status: "accepted" })
const open = (answers: Answers = {}) =>
  renderLibrary(`/documents/${ANALYSIS}`, {
    [REMOVE]: accepted,
    [REPEAT]: accepted,
    [`GET /v1/operations/${OPERATION}`]: operation({}),
    ...answers,
  })
const press = async (name: string) =>
  fireEvent.click(await screen.findByRole("button", { name }))
const answer = async (name: string) =>
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", { name })
  )
const keysOf = (calls: GatewayRequest[], method: string) =>
  calls
    .filter((call) => call.method === method)
    .map(({ headers }) => headers?.["Idempotency-Key"])

beforeEach(() => localStorage.clear())

describe("the deletion of an item", () => {
  it("names the item, what goes and what stays before it asks the server", async () => {
    const calls = open()
    await press("Delete from the library…")

    const question = await screen.findByRole("alertdialog")
    expect(question).toHaveTextContent("Evidence at the boundary")
    expect(question).toHaveTextContent(/page or the file/i)
    expect(question).toHaveTextContent(/no undo/i)
    expect(question).toHaveTextContent(/backups/i)
    expect(question).toHaveTextContent(/forwarded/i)
    await answer("Keep the item")
    expect(calls.some(({ method }) => method === "DELETE")).toBe(false)
  })

  it.each([
    ["repository", /repository stays in your catalog/i],
    ["social", /post stays with its service/i],
    ["note", /note stays in your vault/i],
    ["ai_archive_project", /archive keeps its copy/i],
  ])("says that the source of the kind %s stays", async (family, text) => {
    open({ [routes.analysis]: () => ({ ...analysis, family }) })
    await press("Delete from the library…")
    expect(await screen.findByRole("alertdialog")).toHaveTextContent(text)
  })

  it("follows the deletion on the page of its operation", async () => {
    open({
      [`GET /v1/operations/${OPERATION}`]: operation({
        stage: "erasing_files",
      }),
    })
    await press("Delete from the library…")
    await answer("Delete the item")

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Deletion from the library",
      })
    ).toBeInTheDocument()
    expect(screen.getByText(/the item left the library/i)).toBeVisible()
    expect(screen.getByText(/files are being erased/i)).toBeVisible()
  })

  it("sends the same key again after a lost answer", async () => {
    let tries = 0
    const calls = open({
      [REMOVE]: () => {
        tries += 1
        if (tries === 1) throw { kind: "offline" }
        return accepted()
      },
    })
    await press("Delete from the library…")
    await answer("Delete the item")
    expect(await screen.findByRole("alert")).toHaveTextContent(/not known/i)
    await answer("Try again")

    await screen.findByRole("heading", { name: "Deletion from the library" })
    const [first, second] = keysOf(calls, "DELETE")
    expect(first).toBeTruthy()
    expect(second).toBe(first)
  })
})

describe("a new analysis of an item", () => {
  it("says that it costs a call and that the old one stays", async () => {
    const calls = open({
      [`GET /v1/operations/${OPERATION}`]: operation({
        kind: "library.item.reanalyze",
      }),
    })
    await press("Analyse again…")
    const question = await screen.findByRole("alertdialog")
    expect(question).toHaveTextContent(/paid call/i)
    expect(question).toHaveTextContent(/stays until the new one/i)
    await answer("Analyse again")

    await screen.findByRole("heading", { level: 1, name: /new analysis/i })
    expect(keysOf(calls, "POST")[0]).toBeTruthy()
  })

  it("leads back to the old analysis after a failure", async () => {
    open({
      [`GET /v1/operations/${OPERATION}`]: operation({
        kind: "library.item.reanalyze",
        status: "failed",
        errors: [
          {
            code: "knowledge.reanalysis.limit_reached",
            message: "The limit of today is used up.",
            retryable: true,
          },
        ],
        terminated_at: "2026-12-25T00:00:01Z",
      }),
    })
    await press("Analyse again…")
    await answer("Analyse again")

    expect(
      await screen.findByText("The limit of today is used up.")
    ).toBeVisible()
    fireEvent.click(screen.getByRole("link", { name: "Back to the item" }))
    expect(
      await screen.findByRole("heading", { name: "Evidence at the boundary" })
    ).toBeVisible()
  })

  it("shows the way to the analysis that the library shows now", async () => {
    const newer = "018f0000-0000-7000-8000-00000000f009"
    open({
      [routes.analysis]: () => ({ ...analysis, newer_analysis_id: newer }),
    })
    expect(
      await screen.findByRole("link", { name: "Open the newer analysis" })
    ).toHaveAttribute("href", `/documents/${newer}`)
  })
})

describe("the operation of a capture", () => {
  const capture = (changes: object) =>
    renderLibrary(`/operations/${OPERATION}`, {
      [`GET /v1/operations/${OPERATION}`]: operation({
        kind: "content.capture.submit",
        status: "partially_succeeded",
        terminated_at: "2026-12-25T00:00:01Z",
        results: [{ result_kind: "content.document", target: "document:a" }],
        ...changes,
      }),
      [`DELETE /v1/library/captures/${OPERATION}`]: accepted,
    })

  it("deletes what has no analysis", async () => {
    const calls = capture({})
    await press("Delete what is saved…")
    await answer("Delete the item")
    await waitFor(() => expect(keysOf(calls, "DELETE")[0]).toBeTruthy())
  })

  it.each([
    ["it runs", { status: "running", terminated_at: null }],
    ["it saved nothing", { status: "failed", results: [] }],
    ["it is an import", { kind: "ai_archive.import" }],
  ])("offers no deletion when %s", async (_, changes) => {
    capture(changes)
    await screen.findByRole("heading", { level: 1 })
    expect(
      await screen.findByText(/^(running|failed|partially_)/)
    ).toBeVisible()
    expect(screen.queryByRole("button", { name: /delete/i })).toBeNull()
  })

  it("does not open an analysis that is deleted", async () => {
    capture({
      status: "succeeded",
      item_removed: true,
      results: [
        { result_kind: "knowledge.analysis", target: `analysis:${ANALYSIS}` },
      ],
    })
    expect(
      await screen.findByText(/was deleted from the library/i)
    ).toBeVisible()
    expect(screen.queryByText(/the document is saved/i)).toBeNull()
    expect(screen.queryByRole("button", { name: /delete/i })).toBeNull()
  })
})
