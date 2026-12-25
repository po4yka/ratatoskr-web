import type { Gateway } from "@/api/gateway/client"
import type { HttpApiError } from "@/api/gateway/errors"
import type { components } from "@/api/generated/schema"
import { sha256Hex } from "@/lib/digest"

type Schemas = components["schemas"]
type Finalized = Schemas["CaptureAccepted"] | Schemas["UploadCompletionOutcome"]

const FILES = "/v1/captures/files"
const MAX_BYTES = 52_428_800
/** A request that is lost costs this much again, and the largest file takes 13. */
const CHUNK_BYTES = 4 * 1024 * 1024
/** The server looks for the mark of a PDF in this part of the file. */
const HEAD_BYTES = 1024
const PDF_MARK = "%PDF-"

export type FileProblem = "empty" | "too_large" | "not_pdf" | "unreadable"

/** Why the server cannot take this file, or null. It sends nothing. */
export async function problemOf(file: File): Promise<FileProblem | null> {
  if (file.size === 0) return "empty"
  if (file.size > MAX_BYTES) return "too_large"
  try {
    const head = await file.slice(0, HEAD_BYTES).arrayBuffer()
    const text = new TextDecoder("latin1").decode(head)
    return text.includes(PDF_MARK) ? null : "not_pdf"
  } catch {
    // The file was moved or changed after it was chosen.
    return "unreadable"
  }
}

/** The bytes that arrived are not the bytes that were sent. */
export class DigestMismatch extends Error {}

/** The server takes no chunk of this size. That says nothing about the file. */
export class ChunkTooLarge extends Error {}

/** Only the last request makes a capture, so only its failure leaves that open. */
export class CaptureUnclear extends Error {
  readonly failure: unknown

  constructor(failure: unknown) {
    super("The end of the upload failed.")
    this.failure = failure
  }
}

export interface FileUpload {
  readonly file: File
  /** One key makes one capture, however often the file is sent. */
  readonly idempotencyKey: string
  readonly signal: AbortSignal
  /** With all bytes the last request follows, and nothing can be stopped. */
  readonly onSent: (bytes: number) => void
}

async function answerOf<T>(answer: Promise<T | undefined>): Promise<T> {
  const value = await answer
  if (value === undefined) throw new Error("The answer was empty.")
  return value
}

const isTooLarge = (failure: unknown) =>
  (failure as Partial<HttpApiError> | null)?.status === 413

const sessionPath = (token: string) => `${FILES}/${encodeURIComponent(token)}`

/**
 * Send a PDF file and start its capture. A repeat with the same key sends only
 * the chunks that are missing. An abort before the last request leaves nothing.
 */
export async function captureFile(
  gateway: Gateway,
  { file, idempotencyKey, signal, onSent }: FileUpload
): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const hex = await sha256Hex(bytes)
  signal.throwIfAborted()
  const body: Schemas["UploadSessionRequest"] = {
    declared_size_bytes: bytes.length,
    media_type: "application/pdf",
    digest: { algorithm: "sha256", hex },
    chunk_size_bytes: CHUNK_BYTES,
  }
  const { resumption_token } = await answerOf(
    gateway.request<Schemas["UploadSessionOpened"]>({
      path: FILES,
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body,
      signal,
    })
  )
  const session = sessionPath(resumption_token)
  const { session_state, received_chunks } = await answerOf(
    gateway.request<Schemas["UploadStatusResponse"]>({
      path: `${session}/status`,
      signal,
    })
  )
  signal.throwIfAborted()

  // A finalized session has its operation already and takes no chunks.
  if (session_state === "open") {
    const received = new Set(received_chunks)
    for (let start = 0; start < bytes.length; start += CHUNK_BYTES) {
      const index = start / CHUNK_BYTES
      const chunk = bytes.subarray(start, start + CHUNK_BYTES)
      if (!received.has(index))
        await gateway
          .request({
            path: `${session}/chunks/${index}`,
            method: "PUT",
            bytes: chunk,
            signal,
          })
          .catch((failure: unknown) => {
            throw isTooLarge(failure) ? new ChunkTooLarge("413") : failure
          })
      signal.throwIfAborted()
      onSent(start + chunk.length)
    }
  }
  onSent(bytes.length)
  return finalize(gateway, resumption_token)
}

/** It has no signal: a capture that may have started cannot be taken back here. */
async function finalize(gateway: Gateway, token: string): Promise<string> {
  const body: Schemas["UploadFinalizeRequest"] = { resumption_token: token }
  let answer: Finalized
  try {
    answer = await answerOf(
      gateway.request<Finalized>({
        path: `${sessionPath(token)}/finalize`,
        method: "POST",
        body,
      })
    )
  } catch (failure) {
    throw new CaptureUnclear(failure)
  }
  if ("outcome" in answer) throw new DigestMismatch("The digest differs.")
  return answer.operation_id
}
