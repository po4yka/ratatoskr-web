import type { Gateway, GatewayRequest } from "@/api/gateway/client"
import type { HttpApiError } from "@/api/gateway/errors"
import { digestFile, UnreadableFile } from "@/lib/file-digest"
import { isUnclear } from "@/lib/request-failure"
import { askPatiently, type Patience } from "./patient-request"
import type { UploadSchemas, UploadTarget } from "./upload-target"

/** How often in a row a chunk may fail before the user has to decide. */
const TRIES = 3
const ZIP_MARK = "PK"

export type FileProblem = "empty" | "too_large" | "not_zip" | "unreadable"

/** Why the server cannot take this file, or null. It sends nothing. */
export async function problemOf(
  file: File,
  { maxBytes }: UploadTarget
): Promise<FileProblem | null> {
  if (file.size === 0) return "empty"
  if (file.size > maxBytes) return "too_large"
  try {
    const head = await file.slice(0, ZIP_MARK.length).arrayBuffer()
    return new TextDecoder("latin1").decode(head) === ZIP_MARK
      ? null
      : "not_zip"
  } catch {
    // The file was moved or changed after it was chosen.
    return "unreadable"
  }
}

/** The part of the upload that failed: each reads the same status differently. */
type Stage = "read" | "hash" | "open" | "send" | "finalize" | "digest"

export class UploadFailure extends Error {
  readonly stage: Stage
  readonly failure: unknown
  /** The operation of the import, when the server has made one. */
  readonly operation: string | null

  constructor(
    stage: Stage,
    { failure, operation }: { failure: unknown; operation: string | null }
  ) {
    super(`The upload failed at: ${stage}.`)
    this.stage = stage
    this.failure = failure
    this.operation = operation
  }
}

export interface ArchiveUpload extends Patience {
  readonly target: UploadTarget
  readonly file: File
  /** 1, and one more each time the import of the same file is started anew. */
  readonly attempt: number
  /** The bytes read for the digest. Nothing is sent before its end. */
  readonly onRead: (bytes: number) => void
  /** With all bytes the last request follows, and nothing can be stopped. */
  readonly onSent: (bytes: number) => void
}

/**
 * The same file gives the same key, so a page that was closed goes on where it
 * stopped, and also the second or third import of a file does.
 */
const keyOf = ({ target, attempt }: ArchiveUpload, sha256: string) =>
  `${target.id}:${sha256}${attempt === 1 ? "" : `:${attempt}`}`

async function digestOf(upload: ArchiveUpload): Promise<string> {
  try {
    return await digestFile(upload.file, upload)
  } catch (failure) {
    const stage = failure instanceof UnreadableFile ? "read" : "hash"
    throw new UploadFailure(stage, { failure, operation: null })
  }
}

async function chunkOf({ file, target }: ArchiveUpload, index: number) {
  const start = index * target.chunkBytes
  try {
    return new Uint8Array(
      await file.slice(start, start + target.chunkBytes).arrayBuffer()
    )
  } catch (failure) {
    throw new UploadFailure("read", { failure, operation: null })
  }
}

const codeOf = (failure: unknown) =>
  (failure as Partial<HttpApiError> | null)?.code

/**
 * Sends the archive and returns its operation. A repeat for the same file sends
 * only the missing chunks. An abort before the last request starts no import.
 */
export async function sendArchive(
  gateway: Gateway,
  upload: ArchiveUpload
): Promise<string> {
  const { target, file, signal, onSent } = upload
  const { chunkBytes } = target
  let operation: string | null = null
  /** Failures since the last chunk that arrived. */
  let failures = 0

  async function ask<T>(stage: Stage, request: GatewayRequest): Promise<T> {
    try {
      const answer = await askPatiently(
        () => gateway.request<T>(request),
        upload
      )
      if (answer === undefined) throw new Error("The answer was empty.")
      return answer
    } catch (failure) {
      throw new UploadFailure(stage, { failure, operation })
    }
  }

  /** Sends what is missing, after the server said what it has. */
  async function sendMissing(session: string): Promise<void> {
    const { session_state, received_chunks } = await ask<
      UploadSchemas["UploadStatusResponse"]
    >("send", { path: `${session}/status`, signal })
    signal.throwIfAborted()
    // A finalized session has the archive already and takes no chunks.
    if (session_state !== "open") return
    const received = new Set(received_chunks)
    const count = Math.ceil(file.size / chunkBytes)
    for (let index = 0; index < count; index += 1) {
      if (!received.has(index)) {
        await ask("send", {
          path: `${session}/chunks/${index}`,
          method: "PUT",
          bytes: await chunkOf(upload, index),
          signal,
        })
        failures = 0
      }
      signal.throwIfAborted()
      onSent(Math.min((index + 1) * chunkBytes, file.size))
    }
  }

  const sha256 = await digestOf(upload)
  signal.throwIfAborted()
  const base = `${target.base}/${target.id}`
  const metadata: UploadSchemas["PrepareArchive"] = {
    byte_size: file.size,
    sha256,
  }
  const prepared = await ask<UploadSchemas["ArchivePrepared"]>("open", {
    path: base,
    method: "POST",
    headers: { "Idempotency-Key": keyOf(upload, sha256) },
    body: metadata,
    signal,
  })
  operation = prepared.operation_id
  const uploads = `${base}/${encodeURIComponent(operation)}/uploads`
  const declaration: UploadSchemas["UploadSessionRequest"] = {
    declared_size_bytes: file.size,
    media_type: "application/zip",
    digest: { algorithm: "sha256", hex: sha256 },
    chunk_size_bytes: chunkBytes,
  }
  const { resumption_token } = await ask<UploadSchemas["UploadSessionOpened"]>(
    "open",
    { path: uploads, method: "POST", body: declaration, signal }
  )
  const session = `${uploads}/${encodeURIComponent(resumption_token)}`

  for (;;) {
    try {
      await sendMissing(session)
      break
    } catch (failure) {
      // Edge can answer 502 to a chunk whose session has ended. The status is a
      // read, so it renews the session and says what arrived.
      failures += 1
      if (!canGoOn(failure) || failures === TRIES) throw failure
    }
  }
  onSent(file.size)

  // The request has no signal: an import that may have started cannot be taken back here.
  const body: UploadSchemas["UploadFinalizeRequest"] = { resumption_token }
  try {
    const { outcome } = await ask<UploadSchemas["UploadCompletionOutcome"]>(
      "finalize",
      { path: `${session}/finalize`, method: "POST", body }
    )
    if (outcome === "digest_mismatch")
      throw new UploadFailure("digest", { failure: null, operation })
  } catch (failure) {
    if (!isDelivering(failure, target)) throw failure
  }
  return operation
}

const canGoOn = (failure: unknown) =>
  failure instanceof UploadFailure &&
  failure.stage === "send" &&
  isUnclear(failure.failure)

/** The delivery goes on without the request, and the operation shows its end. */
const isDelivering = (failure: unknown, { codes }: UploadTarget) =>
  failure instanceof UploadFailure &&
  codeOf(failure.failure) === `${codes}.finalize_running`
