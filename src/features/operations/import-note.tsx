import { Link, useSearchParams } from "react-router"
import { isTerminal, type OperationSnapshot } from "./operation-state"
import { isImport } from "./operation-work"

/** The operation does not name its provider, so the address does. */
const PROVIDERS = new Map([
  ["instagram", ["/social/instagram", "Data exports of Instagram"]],
  ["threads", ["/social/threads", "Data exports of Threads"]],
  ["chatgpt", ["/archives/chatgpt/imports", "Imports of ChatGPT"]],
  ["claude", ["/archives/claude/imports", "Imports of Claude"]],
])

/** Where an import shows what it found. */
export function ImportNote({
  operation,
}: {
  readonly operation: OperationSnapshot
}) {
  const provider = useSearchParams()[0].get("provider") ?? ""
  const [address, label] = PROVIDERS.get(provider) ?? []
  if (!isImport(operation)) return null
  return (
    <>
      <p className="text-body">
        {isTerminal(operation.status)
          ? "The import has ended. The page of the provider shows what it found."
          : "The import has not ended yet. You can leave this page."}
      </p>
      {address === undefined ? null : (
        <Link
          className="self-start text-body underline underline-offset-4"
          to={address}
        >
          {label}
        </Link>
      )}
    </>
  )
}
