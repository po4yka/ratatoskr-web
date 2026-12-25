import { fireEvent, render, screen } from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router"
import { GatewayProvider } from "@/api/gateway/context"
import type { Gateway, GatewayRequest } from "@/api/gateway/client"
import { CapabilitiesProvider } from "@/capabilities/capabilities-context"
import CapturePage from "./capture-page"

export const FILES = "/v1/captures/files"
export const MIB = 1024 * 1024
export const TOKEN = "rst_0v8k4a2j9pm1d7n5tp3es6ua"

/** A PDF of `size` bytes, or a file that is none. */
export const file = (size: number, head = "%PDF-1.7\n") => {
  const bytes = new Uint8Array(size)
  bytes.set(new TextEncoder().encode(head).slice(0, size))
  return new File([bytes], "paper.pdf", { type: "application/pdf" })
}

type Answer = (request: GatewayRequest) => unknown

/** A server that keeps the chunks of one upload, with some answers replaced. */
export function server(answers: Readonly<Record<string, Answer>> = {}) {
  const calls: GatewayRequest[] = []
  const stored = new Set<number>()
  const routes: Record<string, Answer> = {
    "GET /v1/capabilities": () => ({
      capabilities: ["content.submit", "content.submit_file"],
      services: [],
    }),
    "GET /v1/operations": () => ({ operations: [], next_cursor: null }),
    [`POST ${FILES}`]: ({ body }) => ({
      resumption_token: TOKEN,
      chunk_size_bytes: (body as { chunk_size_bytes: number }).chunk_size_bytes,
      expires_at: "2026-12-26T00:00:00Z",
    }),
    [`GET ${FILES}/${TOKEN}/status`]: () => ({
      resumption_token: TOKEN,
      session_state: "open",
      received_chunks: [...stored],
      received_chunks_count: stored.size,
      missing_chunks_count: 0,
    }),
    [`PUT ${FILES}/${TOKEN}/chunks`]: ({ path }) => {
      stored.add(Number(path.split("/").pop()))
      return {}
    },
    [`POST ${FILES}/${TOKEN}/finalize`]: () => ({
      operation_id: "operation-7",
      status: "accepted",
    }),
    ...answers,
  }
  const request = async (call: GatewayRequest) => {
    calls.push(call)
    const path = call.path.replace(/\/chunks\/\d+$/, "/chunks")
    return routes[`${call.method ?? "GET"} ${path}`](call)
  }
  const gateway: Gateway = { request: request as Gateway["request"] }
  render(
    <MemoryRouter initialEntries={["/capture"]}>
      <GatewayProvider gateway={gateway}>
        <CapabilitiesProvider gateway={gateway}>
          <Routes>
            <Route element={<CapturePage />} path="/capture" />
            <Route element={<p>the operation</p>} path="/operations/:id" />
          </Routes>
        </CapabilitiesProvider>
      </GatewayProvider>
    </MemoryRouter>
  )
  const sent = (method: string, end: string) =>
    calls.filter(
      (call) =>
        call.path.startsWith(FILES) &&
        (call.method ?? "GET") === method &&
        call.path.includes(end)
    )
  return { calls, sent, uploads: () => sent("PUT", "/chunks/") }
}

export const send = () =>
  // jsdom checks its own list of files and not the one of the event.
  fireEvent.submit(screen.getByRole("form", { name: "Capture a PDF file" }))

export async function choose(chosen: File) {
  fireEvent.change(await screen.findByLabelText("PDF file"), {
    target: { files: [chosen] },
  })
  send()
}
