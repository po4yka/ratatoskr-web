import type { Gateway } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"

export type LibraryAnalysis = components["schemas"]["LibraryAnalysis"]
export type LibraryBlock = components["schemas"]["LibraryBlock"]
export type DocumentPage = components["schemas"]["LibraryDocumentPage"]
export type ReadState = components["schemas"]["ReadState"]
type ReadStateResource = components["schemas"]["ReadStateResource"]
type ReplaceReadState = components["schemas"]["ReplaceReadState"]
type LibraryFavorite = components["schemas"]["LibraryFavorite"]

/** Without a body, nobody knows what the server stored. */
function stored<Answer>(answer: Answer | undefined): Answer {
  if (answer === undefined) throw new Error("The answer was empty.")
  return answer
}

/** The calls about one analysis, all through the one gateway. */
export function readerSource(gateway: Gateway, analysisId: string) {
  const path = `/v1/library/items/${encodeURIComponent(analysisId)}`
  return {
    analysis: (signal: AbortSignal) =>
      gateway.request<LibraryAnalysis>({ path, signal }),
    part: (offset: number, signal: AbortSignal) =>
      gateway.request<DocumentPage>({
        path: `${path}/document`,
        query: { offset },
        signal,
      }),
    /** Answers with the state that the server stored. */
    async setReadState(read_state: ReadState): Promise<ReadState> {
      const body: ReplaceReadState = { read_state }
      const answer = await gateway.request<ReadStateResource>({
        path: `${path}/read-state`,
        method: "PUT",
        body,
      })
      return stored(answer).read_state
    },
    /** Answers with the flag that the server stored. */
    async setFavorite(favorite: boolean): Promise<boolean> {
      const body: LibraryFavorite = { favorite }
      const answer = await gateway.request<LibraryFavorite>({
        path: `${path}/favorite`,
        method: "PUT",
        body,
      })
      return stored(answer).favorite
    },
  }
}

export type ReaderSource = ReturnType<typeof readerSource>
