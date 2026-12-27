import type { OperationSnapshot } from "./operation-state"

const DIGEST_KIND = "channel_digest.run"
const CHANNEL_KIND = "channel_digest.subscription.set"
export const DELETION_KIND = "library.item.delete"
export const REANALYSIS_KIND = "library.item.reanalyze"

const CAPTURE = {
  title: "Capture operation",
  tooLate:
    "This capture can no longer be stopped. Its result appears on this page.",
  unknown: "the capture stops",
  question: "Stop this capture?",
  confirm: "Stop the capture",
  consequence:
    "The capture ends without the rest of its result. What is saved stays, and you can capture the address again.",
}

const IMPORT: typeof CAPTURE = {
  title: "Import of a data export",
  tooLate:
    "This import can no longer be stopped. Its result appears on this page.",
  unknown: "the import stops",
  question: "Stop this import?",
  confirm: "Stop the import",
  consequence:
    "The import ends, and the server drops the file. You can send the same export again.",
}

const DIGEST: typeof CAPTURE = {
  title: "Channel digest",
  tooLate:
    "This digest can no longer be stopped. Its result appears on this page.",
  unknown: "the digest stops",
  question: "Stop this digest?",
  confirm: "Stop the digest",
  consequence: "The digest ends without a result. You can ask for another one.",
}

const CHANNEL: typeof CAPTURE = {
  title: "Change of a channel",
  tooLate:
    "This change can no longer be stopped. Its result appears on this page.",
  unknown: "the change stops",
  question: "Stop this change?",
  confirm: "Stop the change",
  consequence: "The channel stays as it is.",
}

const REANALYSIS: typeof CAPTURE = {
  title: "New analysis of an item",
  tooLate:
    "This analysis can no longer be stopped. Its result appears on this page.",
  unknown: "the analysis stops",
  question: "Stop this analysis?",
  confirm: "Stop the analysis",
  consequence: "The library keeps the analysis that it has.",
}

const DELETION: typeof CAPTURE = {
  ...CAPTURE,
  title: "Deletion from the library",
}

const IMPORTS = new Map([
  ["social_export.import", IMPORT],
  ["ai_archive.import", { ...IMPORT, title: "Import of an AI archive" }],
])
const WORKS = new Map([
  ...IMPORTS,
  [DIGEST_KIND, DIGEST],
  [CHANNEL_KIND, CHANNEL],
  [DELETION_KIND, DELETION],
  [REANALYSIS_KIND, REANALYSIS],
])

export const isImport = ({ kind }: OperationSnapshot) => IMPORTS.has(kind ?? "")

export const isDigestWork = ({ kind }: OperationSnapshot) =>
  kind === DIGEST_KIND || kind === CHANNEL_KIND

/** The words for the kind of work that an operation does. */
export const workOf = ({ kind }: OperationSnapshot) =>
  WORKS.get(kind ?? "") ?? CAPTURE
