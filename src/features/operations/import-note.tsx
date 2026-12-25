import { Link, useSearchParams } from "react-router"
import { isTerminal, type OperationSnapshot } from "./operation-state"
import { isImport } from "./operation-work"

/** The operation does not name its provider, so the address does. */
const PROVIDERS = new Map([
  ["instagram", "Instagram"],
  ["threads", "Threads"],
])

/** Where an import of a data export shows what it found. */
export function ImportNote({
  operation,
}: {
  readonly operation: OperationSnapshot
}) {
  const provider = useSearchParams()[0].get("provider") ?? ""
  const name = PROVIDERS.get(provider)
  if (!isImport(operation)) return null
  return (
    <>
      <p className="text-body">
        {isTerminal(operation.status)
          ? "The import has ended. The page of the provider shows what it found."
          : "The import has not ended yet. You can leave this page."}
      </p>
      {name === undefined ? null : (
        <Link
          className="self-start text-body underline underline-offset-4"
          to={`/social/${provider}`}
        >
          {`Data exports of ${name}`}
        </Link>
      )}
    </>
  )
}
