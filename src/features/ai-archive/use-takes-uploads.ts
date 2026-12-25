import { useCapabilities } from "@/capabilities/capabilities-context"
import { evaluateGate } from "@/capabilities/gating"
import type { ArchiveWords } from "./archive-words"

/** Whether this deployment takes the archives of the provider from a browser. */
export const useTakesUploads = ({ id }: ArchiveWords) =>
  evaluateGate({ requires: `ai_archives.${id}` }, useCapabilities()).state ===
  "available"
