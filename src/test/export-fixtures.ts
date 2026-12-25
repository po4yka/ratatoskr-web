import { fireEvent, screen } from "@testing-library/react"
import type { GatewayRequest } from "@/api/gateway/client"
import { sha256Hex } from "@/lib/digest"
import { stubWorker } from "./digest-worker"
import { capabilitiesWith } from "./github-fixtures"
import type { Answers } from "./library-fixtures"
import { renderSocial, type Provider } from "./social-fixtures"

export const MIB = 1024 * 1024
export const OPERATION = "018f0000-0000-7000-8000-00000000e001"
const TOKEN = "rst_0v8k4a2j9pm1d7n5tp3es6ua"

const BASE = "/v1/social-exports/instagram"
const SESSION = `${BASE}/${OPERATION}/uploads/${TOKEN}`
export const upload = {
  prepare: `POST ${BASE}`,
  open: `POST ${BASE}/${OPERATION}/uploads`,
  status: `GET ${SESSION}/status`,
  chunk: (index: number) => `PUT ${SESSION}/chunks/${index}`,
  finalize: `POST ${SESSION}/finalize`,
}

/** A ZIP file of `size` bytes, or a file that is none. */
export const archive = (size: number, head = "PK\u0003\u0004") => {
  const bytes = new Uint8Array(size)
  bytes.set(new TextEncoder().encode(head).slice(0, size))
  return new File([bytes], "export.zip", { type: "application/zip" })
}
export const digestOf = async (file: File) =>
  sha256Hex(new Uint8Array(await file.arrayBuffer()))

export const deployment = (provider: Provider, names: string[]) => ({
  ...capabilitiesWith(provider),
  capabilities: ["library.search", ...names],
})

/** The page of Instagram, at a server that keeps the chunks of one upload. */
export function renderUpload(answers: Answers = {}) {
  stubWorker()
  const stored = new Set<number>()
  const chunks = Object.fromEntries(
    [0, 1, 2].map((index) => [
      upload.chunk(index),
      () => {
        stored.add(index)
        return {}
      },
    ])
  )
  const calls = renderSocial("instagram", {
    "GET /v1/capabilities": () =>
      deployment("instagram", ["social_exports.instagram"]),
    [`GET /v1/operations/${OPERATION}`]: () => ({
      operation_id: OPERATION,
      kind: "social_export.import",
      status: "succeeded",
      retryable: false,
      accepted_at: "2026-12-25T00:00:00Z",
      status_changed_at: "2026-12-25T00:00:00Z",
    }),
    [upload.prepare]: () => ({
      operation_id: OPERATION,
      status: "accepted",
      upload_path: `${BASE}/${OPERATION}/uploads`,
    }),
    [upload.open]: () => ({
      resumption_token: TOKEN,
      chunk_size_bytes: 8 * MIB,
      expires_at: "2026-12-26T00:00:00Z",
    }),
    [upload.status]: () => ({
      resumption_token: TOKEN,
      session_state: "open",
      received_chunks: [...stored],
      received_chunks_count: stored.size,
      missing_chunks_count: 0,
    }),
    ...chunks,
    [upload.finalize]: () => ({ outcome: "stored" }),
    ...answers,
  })
  const sent = (route: string) =>
    calls.filter(({ method, path }) => `${method ?? "GET"} ${path}` === route)
  return {
    calls,
    stored,
    sent,
    keys: () =>
      sent(upload.prepare).map(
        ({ headers }: GatewayRequest) => headers?.["Idempotency-Key"]
      ),
  }
}

export const send = () =>
  // jsdom checks its own list of files and not the one of the event.
  fireEvent.submit(
    screen.getByRole("form", { name: "Import a data export of Instagram" })
  )

export async function choose(chosen: File) {
  fireEvent.change(await screen.findByLabelText("ZIP file of the export"), {
    target: { files: [chosen] },
  })
  send()
}
