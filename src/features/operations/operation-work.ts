import type { OperationSnapshot } from "./operation-state"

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

const WORKS = new Map([
  ["social_export.import", IMPORT],
  ["ai_archive.import", { ...IMPORT, title: "Import of an AI archive" }],
])

export const isImport = ({ kind }: OperationSnapshot) => WORKS.has(kind ?? "")

/** The words for the kind of work that an operation does. */
export const workOf = ({ kind }: OperationSnapshot) =>
  WORKS.get(kind ?? "") ?? CAPTURE
