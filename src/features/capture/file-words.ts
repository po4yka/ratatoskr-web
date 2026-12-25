import type { HttpApiError } from "@/api/gateway/errors"
import { describeFailure, isUnclear } from "@/lib/request-failure"
import {
  ChunkTooLarge,
  CaptureUnclear,
  DigestMismatch,
  type FileProblem,
} from "./file-upload"

const TOO_LARGE = "The file is larger than 50 MiB."
const NOT_PDF = "This file is not a PDF."

export const PROBLEMS: Readonly<Record<FileProblem, string>> = {
  empty: "The file is empty.",
  too_large: TOO_LARGE,
  not_pdf: NOT_PDF,
  unreadable: "The file could not be read. Choose it again.",
}

const REFUSALS = new Map([
  [409, "The file changed since the last try. Send it again."],
  [413, TOO_LARGE],
  [415, NOT_PDF],
])

function describeRefusal(failure: unknown): string {
  const { status, code } = (failure ?? {}) as Partial<HttpApiError>
  if (code === "platform.capture.storage_full")
    return "The server has no room for the file now. Try again later."
  if (status === 503) return "This deployment does not take files now."
  return (
    REFUSALS.get(status ?? 0) ??
    describeFailure(
      failure,
      "The file could not be sent. Send it again: what arrived stays."
    )
  )
}

/** One sentence for a failed upload. It never holds the name of the file. */
export function describeUpload(failure: unknown): string {
  if (failure instanceof DigestMismatch)
    return "The file did not arrive as it is on your device. Send it again."
  if (failure instanceof ChunkTooLarge)
    return "This server does not take pieces of 4 MiB. Its operator has to raise the limit for the size of a request."
  if (!(failure instanceof CaptureUnclear)) return describeRefusal(failure)
  return isUnclear(failure.failure)
    ? "No clear answer came, so it is not known whether the capture started. Send the file again: that makes no second capture."
    : describeRefusal(failure.failure)
}

/** Whether the next try needs a new key, because the old one ended. */
export function endsTheKey(failure: unknown): boolean {
  if (failure instanceof DigestMismatch) return true
  const cause = failure instanceof CaptureUnclear ? failure.failure : failure
  const { status } = (cause ?? {}) as Partial<HttpApiError>
  return status === 409 || status === 415
}
