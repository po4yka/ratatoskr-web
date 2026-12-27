import { useSearchParams } from "react-router"
import { PlainLink } from "@/components/plain-link"
import { ItemDeletion } from "@/features/library-item/item-deletion"
import { isTerminal, type OperationSnapshot } from "./operation-state"
import { DELETION_KIND, REANALYSIS_KIND } from "./operation-work"

const ERASING =
  "The item left the library. Its files are being erased, which can take hours while other work runs."

function deletionText({ stage, status }: OperationSnapshot): string | null {
  if (status === "succeeded") return "The item is deleted."
  if (stage === "erasing_files") return ERASING
  return "The server deletes the item. It tries again until nothing is left, and you can leave this page."
}

const FAMILIES = new Map([
  ["document", "article"],
  ["social_source", "social"],
])

/**
 * The family of a document or a post that the library does not show, because it has no analysis.
 * The newest result decides, as it does at the server.
 */
function unshownFamily({ kind, status, results = [] }: OperationSnapshot) {
  if (
    kind !== "content.capture.submit" ||
    !isTerminal(status) ||
    results.some(({ result_kind }) => result_kind === "knowledge.analysis")
  )
    return undefined
  return results
    .map(({ target }) => FAMILIES.get(target.split(":", 1)[0]))
    .findLast((family) => family !== undefined)
}

/** What the operation means for an item of the library. */
export function ItemNote({
  operation,
}: {
  readonly operation: OperationSnapshot
}) {
  const item = useSearchParams()[0].get("item")
  if (operation.kind === DELETION_KIND)
    return <p className="text-body">{deletionText(operation)}</p>
  if (operation.kind === REANALYSIS_KIND && item !== null)
    return (
      <p className="text-body">
        <PlainLink to={`/documents/${encodeURIComponent(item)}`}>
          Back to the item
        </PlainLink>
      </p>
    )
  if (operation.item_removed)
    return (
      <p className="text-body">
        What this capture saved was deleted from the library. Send the address
        or the file again to have it back.
      </p>
    )
  const family = unshownFamily(operation)
  return family === undefined ? null : (
    <div>
      <ItemDeletion
        button="Delete what is saved…"
        family={family}
        name="what this capture saved"
        path={`/v1/library/captures/${encodeURIComponent(operation.operation_id)}`}
      />
    </div>
  )
}
