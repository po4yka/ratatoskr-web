import { UploadForm } from "@/features/archive-upload/upload-form"
import type { UploadTarget } from "@/features/archive-upload/upload-target"
import type { ArchiveWords } from "./archive-words"
import { useTakesUploads } from "./use-takes-uploads"

const MIB = 1024 * 1024

const targetOf = ({ id, name, exportNote }: ArchiveWords): UploadTarget => ({
  id,
  name,
  base: "/v1/ai-archives",
  codes: "platform.ai_archive",
  maxBytes: 10 * 1024 * MIB,
  // The largest piece that the contract has: each one counts for the limit of
  // requests that all sessions of the user share.
  chunkBytes: 16 * MIB,
  texts: {
    heading: `Import an export of ${name}`,
    what: [
      `Ask ${name} for an export of your data, and choose the ZIP file as it came.${exportNote}`,
      "After the import, the texts of your conversations, of their text attachments and of your projects go to a remote model for the analysis. The reasoning of the model and the output of tools are not sent.",
      "The analysis of archives has a limit of its own, so a large archive can take weeks.",
    ],
    help: "One file of at most 10 GiB. The page reads the whole file before it sends anything, which takes more than a minute for a large one. Keep the page open until all of it is sent. If it closes, choose the same file again within a day: the page reads it again and sends only what is missing.",
    tooLarge: "The file is too large for this server.",
  },
})

/** Who brings the exports, and the form where this page can do it. */
export function ArchiveUpload({ words }: { readonly words: ArchiveWords }) {
  const takesUploads = useTakesUploads(words)
  const what = "This page shows what became of them."
  return takesUploads ? (
    <>
      <p className="text-body">
        {`Send your exports of ${words.name} here, or let the Export Agent on your computer bring them. ${what}`}
      </p>
      <UploadForm target={targetOf(words)} />
    </>
  ) : (
    <p className="text-body">
      {`The Export Agent on your computer brings the exports of ${words.name}. ${what}`}
    </p>
  )
}
