import type { HttpApiError } from "@/api/gateway/errors"
import { describeFailure, isUnclear } from "@/lib/request-failure"
import { ExportFailure, type FileProblem } from "./export-upload"
import type { ExportProvider } from "./social-source"

export const WHAT_TO_EXPORT =
  "Export only your saved posts, in the format JSON: photos and videos bring nothing more."
const TOO_LARGE = `The file is too large. ${WHAT_TO_EXPORT}`
const UNREADABLE = "The file could not be read. Choose it again."

export const PROBLEMS: Readonly<Record<FileProblem, string>> = {
  empty: "The file is empty.",
  too_large: TOO_LARGE,
  not_zip: "This is not a ZIP file. Choose the file as the provider gave it.",
  unreadable: UNREADABLE,
}

/** What the user reads about a failed import, and the ways on. */
export interface ExportProblem {
  readonly text: string
  /** The operation that shows more. */
  readonly operation: string | null
  /** The old import is over, so the same file needs a new one. */
  readonly hasEnded: boolean
}

const ENDED = new Map([
  [
    "platform.social_export.ended",
    "The import of this file has already ended.",
  ],
  [
    "platform.social_export.cancelled",
    "The import of this file was cancelled.",
  ],
])

/** Statuses that say nothing about the file, also at the end of the upload. */
const ABOUT_THE_CALLER = new Set([401, 403, 404, 408, 429])

const RESEND = "The file could not be sent. Send it again: what arrived stays."

type Describe = (
  answer: Partial<HttpApiError>,
  provider: ExportProvider
) => string | null

const STAGES: Readonly<Record<ExportFailure["stage"], Describe>> = {
  read: () => UNREADABLE,
  // A page that was open during a deployment can miss the script for it.
  hash: () =>
    "This page could not prepare the file. Load the page again, then choose the file again.",
  digest: () =>
    "The file did not arrive as it is on your device. Send it again.",
  open({ status, code }, { name }) {
    if (status === 413) return TOO_LARGE
    if (code === "platform.social_export.storage_full")
      return "The server has no room for the file now. Try again later."
    return status === 503
      ? `The archive of ${name} takes no exports now. Try again later.`
      : null
  },
  send: ({ status }) =>
    status === 413
      ? "This server does not take pieces of 8 MiB. Its operator has to raise the limit for the size of a request."
      : null,
  finalize(answer, { name }) {
    if (isUnclear(answer))
      return "No clear answer came, so it is not known whether the import started. Send the file again: that makes no second import."
    return ABOUT_THE_CALLER.has(answer.status ?? 0)
      ? null
      : `The archive of ${name} refused this export.`
  },
}

/** It never holds the name of the file. */
export function describeExport(
  failure: unknown,
  provider: ExportProvider
): ExportProblem {
  if (!(failure instanceof ExportFailure))
    return { text: RESEND, operation: null, hasEnded: false }
  const { stage, operation } = failure
  const answer = (failure.failure ?? {}) as Partial<HttpApiError>
  const ended = ENDED.get(answer.code ?? "")
  if (ended !== undefined) return { text: ended, operation, hasEnded: true }
  const text = STAGES[stage](answer, provider)
  return {
    text: text ?? describeFailure(answer, RESEND),
    // Only an import that the service refused has more to show.
    operation: stage === "finalize" && text !== null ? operation : null,
    hasEnded: false,
  }
}
