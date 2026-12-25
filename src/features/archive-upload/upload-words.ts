import type { HttpApiError } from "@/api/gateway/errors"
import { describeFailure, isUnclear } from "@/lib/request-failure"
import { UploadFailure, type FileProblem } from "./send-archive"
import type { UploadTarget } from "./upload-target"

const UNREADABLE = "The file could not be read. Choose it again."

export const problemsOf = ({
  texts,
}: UploadTarget): Readonly<Record<FileProblem, string>> => ({
  empty: "The file is empty.",
  too_large: texts.tooLarge,
  not_zip: "This is not a ZIP file. Choose the file as the provider gave it.",
  unreadable: UNREADABLE,
})

/** What the user reads about a failed import, and the ways on. */
export interface UploadProblem {
  readonly text: string
  /** The operation that shows more. */
  readonly operation: string | null
  /** The old import is over, so the same file needs a new one. */
  readonly hasEnded: boolean
}

/** The words after which the same file needs another key. */
const ENDED = [
  ["ended", "The import of this file has already ended."],
  ["cancelled", "The import of this file was cancelled."],
] as const

/** The key belongs to one kind of client, for example to the Export Agent. */
const KEY_IS_TAKEN = "platform.request.idempotency_conflict"

const endedText = (code: string | undefined, { codes }: UploadTarget) =>
  code === KEY_IS_TAKEN
    ? "Another app of yours has already begun to send this file."
    : ENDED.find(([word]) => code === `${codes}.${word}`)?.[1]

/** Statuses that say nothing about the file, also at the end of the upload. */
const ABOUT_THE_CALLER = new Set([401, 403, 404, 408, 429])

const MIB = 1024 * 1024
const RESEND = "The file could not be sent. Send it again: what arrived stays."

type Describe = (
  answer: Partial<HttpApiError>,
  target: UploadTarget
) => string | null

const STAGES: Readonly<Record<UploadFailure["stage"], Describe>> = {
  read: () => UNREADABLE,
  // A page that was open during a deployment can miss the script for it.
  hash: () =>
    "This page could not prepare the file. Load the page again, then choose the file again.",
  digest: () =>
    "The file did not arrive as it is on your device. Send it again.",
  open({ status, code }, { name, codes, texts }) {
    if (status === 413) return texts.tooLarge
    if (code === `${codes}.storage_full`)
      return "The server has no room for the file now. Try again later."
    // An AI archive that is not ready is a 404, like an unknown provider.
    return status === 503 || status === 404
      ? `The archive of ${name} takes no exports now. Try again later.`
      : null
  },
  send: ({ status }, { chunkBytes }) =>
    status === 413
      ? `This server does not take pieces of ${chunkBytes / MIB} MiB. Its operator has to raise the limit for the size of a request.`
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
export function describeUpload(
  failure: unknown,
  target: UploadTarget
): UploadProblem {
  if (!(failure instanceof UploadFailure))
    return { text: RESEND, operation: null, hasEnded: false }
  const { stage, operation } = failure
  const answer = (failure.failure ?? {}) as Partial<HttpApiError>
  const ended = endedText(answer.code, target)
  if (ended !== undefined) return { text: ended, operation, hasEnded: true }
  const text = STAGES[stage](answer, target)
  return {
    text: text ?? describeFailure(answer, RESEND),
    // Only an import that the service refused has more to show.
    operation: stage === "finalize" && text !== null ? operation : null,
    hasEnded: false,
  }
}
