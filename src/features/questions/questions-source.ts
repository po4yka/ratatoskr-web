import type { Gateway } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"

type Schemas = components["schemas"]
export type Question = Schemas["LibraryQuestion"]
export type Answer = Schemas["LibraryAnswer"]
export type Passage = Schemas["LibraryPassage"]
export type Family = Schemas["QuestionFamily"]

const API = "/v1/library/questions"
const PAGE_SIZE = 20

/** A body has to come with these answers. */
async function answered<Value>(
  answer: Promise<Value | undefined>
): Promise<Value> {
  const value = await answer
  if (value === undefined) throw { kind: "terminal", status: 502 }
  return value
}

export function questionsSource(gateway: Gateway) {
  const pathOf = (id: string) => `${API}/${encodeURIComponent(id)}`
  return {
    page: (cursor: string | null, signal: AbortSignal) =>
      answered(
        gateway.request<Schemas["LibraryQuestionPage"]>({
          path: API,
          query: { limit: PAGE_SIZE, ...(cursor === null ? {} : { cursor }) },
          signal,
        })
      ),
    question: (id: string, signal: AbortSignal) =>
      answered(gateway.request<Question>({ path: pathOf(id), signal })),
    ask: (body: Schemas["AskLibrary"], key: string) =>
      answered(
        gateway.request<Question>({
          path: API,
          method: "POST",
          headers: { "Idempotency-Key": key },
          body,
        })
      ),
    delete: (id: string) =>
      gateway.request({ path: pathOf(id), method: "DELETE" }),
  }
}
