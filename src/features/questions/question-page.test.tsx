import { fireEvent, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { ANALYSIS, failing } from "@/test/library-fixtures"
import {
  answered,
  failed,
  off,
  queued,
  questions,
  renderQuestion,
  type Question,
} from "@/test/question-fixtures"

describe("one question with its answer", () => {
  it("shows each statement with its passages beside it", async () => {
    renderQuestion()
    const answer = within(
      await screen.findByRole("list", { name: "Statements" })
    )
    const [first, second] = answer
      .getAllByText(/Clay stays|Sand warms/)
      .map((text) => within(text.closest("li")!))
    expect(first.getByText("Beds in winter")).toBeVisible()
    expect(first.getByText("Soil notes")).toBeVisible()
    expect(second.queryByText("Beds in winter")).toBeNull()
    expect(
      first.getByText("Article. Came into the library on 2026-12-01.")
    ).toBeVisible()
    expect(
      first.getAllByRole("link", { name: "Open the document" })[0]
    ).toHaveAttribute("href", `/documents/${ANALYSIS}`)
    expect(screen.getByText(/A model wrote the statements/)).toBeVisible()
  })

  it("shows the text of a passage on demand, as text and never as a link", async () => {
    renderQuestion()
    const text = (await screen.findAllByText(/Clay keeps the cold/))[0]
    expect(text).not.toBeVisible()
    fireEvent.click(screen.getAllByText("Text of the passage")[0])
    expect(text).toBeVisible()
    expect(text).toHaveTextContent("<b>Read</b> https://example.org/clay")
    expect(
      screen
        .getAllByRole("link")
        .filter((link) => link.getAttribute("href")?.includes("example.org"))
    ).toEqual([])
  })

  it("says when a passage did not come with the answer", async () => {
    renderQuestion({
      [questions.one]: () => ({
        ...answered,
        answer: { statements: [{ text: "Alone.", passages: [7] }] },
      }),
    })
    expect(
      await screen.findByText("Passage 7 did not come with the answer.")
    ).toBeVisible()
  })

  it.each<[Partial<Question>, string]>([
    [
      { state: "nothing_found" },
      "Your library says nothing about this question.",
    ],
    [
      { state: "withdrawn" },
      "A source that the model got was deleted, and the answer with it.",
    ],
    [failed("provider_unavailable"), "Failed: the model could not be asked."],
    [failed("invalid_answer"), "Failed: no answer passed the checks."],
    [failed("search_timeout"), "Failed: the search took too long."],
    [
      failed("expired"),
      "Failed: the question waited too long for its turn. You can ask it again.",
    ],
    [
      failed("limit_reached"),
      "Failed: the spend limit of the models is used up. Only a higher limit helps.",
    ],
    [failed("moon_phase"), "Failed."],
    [{ state: "put_aside" }, "put aside"],
  ])("says how a question ended: %#", async (changes, words) => {
    renderQuestion({
      [questions.one]: () => ({
        ...queued,
        finished_at: "2026-12-26T09:00:20Z",
        ...changes,
      }),
    })
    expect(await screen.findByText(words)).toBeVisible()
    expect(screen.queryByRole("list", { name: "Statements" })).toBeNull()
  })

  it("says when the limit has room again", async () => {
    renderQuestion({
      [questions.one]: () => failed("limit_reached", "2026-12-27T00:00:00Z"),
    })
    const words = await screen.findByText(/It has room again/)
    expect(words.querySelector("time")).toHaveAttribute(
      "datetime",
      "2026-12-27T00:00:00Z"
    )
  })

  it("warns when the library was searched by words alone", async () => {
    renderQuestion({
      [questions.one]: () => ({ ...answered, search: "text" }),
    })
    expect(await screen.findByText(/searched by words alone/)).toBeVisible()
  })

  it("is deleted after a question, also without the capability", async () => {
    const calls = renderQuestion(off)
    fireEvent.click(
      await screen.findByRole("button", { name: "Delete the question…" })
    )
    const dialog = within(await screen.findByRole("alertdialog"))
    expect(dialog.getByText(/The sources stay/)).toBeVisible()
    fireEvent.click(dialog.getByRole("button", { name: "Delete the question" }))
    await expect.poll(() => window.location.pathname).toBe("/ask")
    expect(calls.some(({ method }) => method === "DELETE")).toBe(true)
  })

  it("says that there is no such question", async () => {
    renderQuestion({
      [questions.one]: failing({ kind: "not-found", status: 404 }),
    })
    expect(
      await screen.findByRole("heading", { name: "No such question" })
    ).toBeVisible()
  })
})
