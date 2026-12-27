import { ConfirmedRequest } from "./confirmed-request"

/** What the deletion leaves, by the kind of the source. */
const STAYS = new Map([
  ["article", "The page or the file that was saved goes too."],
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
  readonly family: string
  readonly button?: string
}) {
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
      There is no undo. {STAYS.get(family)} Answers to questions that used the
      item are withdrawn. Forwarded messages and sent digests stay. Encrypted
      backups can keep the text for about 90 days.
    </ConfirmedRequest>
  )
}
