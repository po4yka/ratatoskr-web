import { fireEvent, screen } from "@testing-library/react"
import { renderChatGpt } from "./chatgpt-fixtures"
import { renderClaude } from "./claude-fixtures"
import { stubWorker } from "./digest-worker"
import { MIB } from "./export-fixtures"
import { capabilitiesWith } from "./github-fixtures"
import type { Answers } from "./library-fixtures"

export const PROVIDERS = [
  ["chatgpt", "ChatGPT"],
  ["claude", "Claude"],
] as const
export type AiProvider = (typeof PROVIDERS)[number][0]

export const OPERATION = "018f0000-0000-7000-8000-00000000e002"
const TOKEN = "rst_0v8k4a2j9pm1d7n5tp3es6ub"
const render = { chatgpt: renderChatGpt, claude: renderClaude }

export const uploadOf = (provider: AiProvider) => {
  const base = `/v1/ai-archives/${provider}`
  const session = `${base}/${OPERATION}/uploads/${TOKEN}`
  return {
    prepare: `POST ${base}`,
    open: `POST ${base}/${OPERATION}/uploads`,
    status: `GET ${session}/status`,
    chunk: (index: number) => `PUT ${session}/chunks/${index}`,
    finalize: `POST ${session}/finalize`,
  }
}

/** A deployment that takes the archives of a provider from a browser. */
export const taking = (provider: AiProvider, names?: string[]) => () => ({
  ...capabilitiesWith(provider),
  capabilities: ["library.search", ...(names ?? [`ai_archives.${provider}`])],
})

/** A page of an archive, at a server that keeps the chunks of one upload. */
export function renderArchive(
  provider: AiProvider,
  {
    path = "/imports",
    answers = {},
  }: { readonly path?: string; readonly answers?: Answers } = {}
) {
  stubWorker()
  const upload = uploadOf(provider)
  const stored: number[] = []
  const chunk = (index: number) => [
    upload.chunk(index),
    () => {
      stored.push(index)
      return {}
    },
  ]
  const calls = render[provider](path, {
    "GET /v1/capabilities": taking(provider),
    [`GET /v1/operations/${OPERATION}`]: () => ({
      operation_id: OPERATION,
      kind: "ai_archive.import",
      status: "accepted",
      retryable: false,
      cancellable: true,
      accepted_at: "2026-12-25T00:00:00Z",
      status_changed_at: "2026-12-25T00:00:00Z",
    }),
    [upload.prepare]: () => ({ operation_id: OPERATION, status: "accepted" }),
    [upload.open]: () => ({
      resumption_token: TOKEN,
      chunk_size_bytes: 16 * MIB,
      expires_at: "2026-12-26T00:00:00Z",
    }),
    [upload.status]: () => ({
      resumption_token: TOKEN,
      session_state: "open",
      received_chunks: stored,
      received_chunks_count: stored.length,
      missing_chunks_count: 0,
    }),
    ...Object.fromEntries([chunk(0), chunk(1)]),
    [upload.finalize]: () => ({ outcome: "stored" }),
    ...answers,
  })
  return {
    stored,
    sent: (route: string) =>
      calls.filter(
        ({ method, path }) => `${method ?? "GET"} ${path}` === route
      ),
  }
}

export async function chooseFor(name: string, file: File) {
  fireEvent.change(await screen.findByLabelText("ZIP file of the export"), {
    target: { files: [file] },
  })
  // jsdom checks its own list of files and not the one of the event.
  fireEvent.submit(
    screen.getByRole("form", { name: `Import an export of ${name}` })
  )
}
