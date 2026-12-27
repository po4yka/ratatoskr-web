import { ConfirmedRequest } from "./confirmed-request"

const FILES = "The page or the file that was saved goes too."
/** What the deletion leaves, by the kind of the source. */
const STAYS = new Map([
  ["article", FILES],
  ["repository", "The repository stays in your catalog and at GitHub."],
  ["social", "The post stays with its service, and so does your copy of it."],
  ["ai_archive_conversation", "The imported archive keeps its copy."],
  ["ai_archive_project", "The imported archive keeps its copy."],
  ["note", "The note stays in your vault."],
])

/** Deletes an item of the library for good, after a question. */
export function ItemDeletion({
  path,
  name,
  family,
  button = "Delete from the library…",
}: {
  /** The route of the item, or of the capture that saved it. */
  readonly path: string
  readonly name: string
  readonly family: string | null
  readonly button?: string
}) {
  const stays = family === null ? FILES : STAYS.get(family)
  return (
    <ConfirmedRequest
      button={button}
      failure={{
        refused: "The item was not deleted.",
        unknown: "the item is being deleted",
      }}
      labels={{
        keep: "Keep the item",
        remove: "Delete the item",
        pending: "Asking the server…",
      }}
      request={{ method: "DELETE", path }}
      title={`Delete ${name}?`}
      variant="destructive"
    >
      Its analyses, tags, highlights and places in collections go for good.
      There is no undo. {stays} Forwarded messages, digests and answers that
      were sent stay. Encrypted backups can keep the text for about 90 days.
    </ConfirmedRequest>
  )
}
