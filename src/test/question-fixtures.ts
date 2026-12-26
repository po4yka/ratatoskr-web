import type { components } from "@/api/generated/schema"
import { ANALYSIS, renderLibrary, type Answers } from "./library-fixtures"

type Schemas = components["schemas"]
export type Question = Schemas["LibraryQuestion"]

const QUESTION = "018f0000-0000-7000-8000-00000000a101"
export const queued: Question = {
  question_id: QUESTION,
  question: "How does clay hold the cold?",
  families: [],
  state: "queued",
  asked_at: "2026-12-26T09:00:00Z",
}
export const answered: Question = {
  ...queued,
  state: "answered",
  finished_at: "2026-12-26T09:00:20Z",
  search: "hybrid",
  answer: {
    statements: [
      { text: "Clay stays cold for longer. See example.org", passages: [1, 2] },
      { text: "Sand warms up first.", passages: [2] },
    ],
    passages: [
      {
        number: 1,
        analysis_id: ANALYSIS,
        block_id: "b1",
        family: "article",
        title: "Beds in winter",
        added_on: "2026-12-01",
        text: "Clay keeps the cold. <b>Read</b> https://example.org/clay",
      },
      {
        number: 2,
        analysis_id: "018f0000-0000-7000-8000-00000000f002",
        family: "note",
        title: "Soil notes",
        added_on: "2026-11-02",
        text: "Sand is quick, clay is slow.",
      },
    ],
  },
}
export const failed = (reason: string, retry_at?: string): Question => ({
  ...queued,
  state: "failed",
  finished_at: "2026-12-26T09:00:20Z",
  failure: { reason, retry_at },
})

export const questions = {
  list: "GET /v1/library/questions",
  ask: "POST /v1/library/questions",
  one: `GET /v1/library/questions/${QUESTION}`,
  delete: `DELETE /v1/library/questions/${QUESTION}`,
}
const capabilities = (names: string[]) => ({
  "GET /v1/capabilities": () => ({ capabilities: names, services: [] }),
})
/** An installation that takes no questions now. */
export const off = capabilities([])

const defaults: Answers = {
  ...capabilities(["library.ask"]),
  [questions.list]: () => ({ items: [answered], next_cursor: null }),
  [questions.ask]: () => queued,
  [questions.one]: () => answered,
  [questions.delete]: () => undefined,
}
export const renderQuestions = (answers: Answers = {}) =>
  renderLibrary("/ask", { ...defaults, ...answers })
export const renderQuestion = (answers: Answers = {}) =>
  renderLibrary(`/ask/${QUESTION}`, { ...defaults, ...answers })
