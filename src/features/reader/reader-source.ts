import type { Gateway } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"

export type LibraryAnalysis = components["schemas"]["LibraryAnalysis"]
export type LibraryBlock = components["schemas"]["LibraryBlock"]
export type DocumentPage = components["schemas"]["LibraryDocumentPage"]
export type ReadState = components["schemas"]["ReadState"]
type ReadStateResource = components["schemas"]["ReadStateResource"]
type ReplaceReadState = components["schemas"]["ReplaceReadState"]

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
    setReadState(read_state: ReadState) {
      const body: ReplaceReadState = { read_state }
      return gateway.request<ReadStateResource>({
        path: `${path}/read-state`,
        method: "PUT",
        body,
      })
    },
  }
}

export type ReaderSource = ReturnType<typeof readerSource>
