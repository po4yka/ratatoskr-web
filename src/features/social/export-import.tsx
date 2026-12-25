import { UploadForm } from "@/features/archive-upload/upload-form"
import type { UploadTarget } from "@/features/archive-upload/upload-target"
import { useCapabilities } from "@/capabilities/capabilities-context"
import { evaluateGate } from "@/capabilities/gating"
import type { ExportProvider } from "./social-source"

const MIB = 1024 * 1024
const WHAT_TO_EXPORT =
  "Export only your saved posts, in the format JSON: photos and videos bring nothing more."

const targetOf = ({ id, name }: ExportProvider): UploadTarget => ({
  id,
  name,
  base: "/v1/social-exports",
  codes: "platform.social_export",
  maxBytes: 512 * MIB,
  chunkBytes: 8 * MIB,
  texts: {
    heading: `Import a data export of ${name}`,
    what: [`Ask ${name} for a download of your information. ${WHAT_TO_EXPORT}`],
    help: "One file of at most 512 MiB. Keep this page open while it is sent. If it closes, choose the same file again to go on.",
    tooLarge: `The file is too large. ${WHAT_TO_EXPORT}`,
  },
})

/** The import of a data export, where the deployment takes one. */
export function ExportImport({
  provider,
}: {
  readonly provider: ExportProvider
}) {
  const gate = evaluateGate(
    { requires: `social_exports.${provider.id}` },
    useCapabilities()
  )
  return gate.state === "available" ? (
    <UploadForm target={targetOf(provider)} />
  ) : null
}
