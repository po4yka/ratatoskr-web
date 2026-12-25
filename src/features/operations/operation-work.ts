import type { OperationSnapshot } from "./operation-state"

const IMPORT_KIND = "social_export.import"

export const isImport = ({ kind }: OperationSnapshot) => kind === IMPORT_KIND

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

/** The words for the kind of work that an operation does. */
export const workOf = (operation: OperationSnapshot) =>
  isImport(operation) ? IMPORT : CAPTURE
