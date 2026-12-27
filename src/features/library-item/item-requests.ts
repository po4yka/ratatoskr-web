import type { Gateway } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"

type Accepted = components["schemas"]["CaptureAccepted"]
type Returned = components["schemas"]["LibrarySourceReturn"]

/** One confirmed click. A repeat after a lost answer sends the same key. */
export interface ItemRequest {
  readonly method: "DELETE" | "POST"
  readonly path: string
  readonly key: string
}

export const requestOf = (
  method: ItemRequest["method"],
  path: string
): ItemRequest => ({ method, path, key: crypto.randomUUID() })

/** Answers with the operation that ends with the outcome. */
export async function send(
  gateway: Gateway,
  { method, path, key }: ItemRequest
): Promise<string> {
  const accepted = await gateway.request<Accepted>({
    path,
    method,
    headers: { "Idempotency-Key": key },
  })
  if (accepted === undefined) throw new Error("The answer was empty.")
  return accepted.operation_id
}

/** Lets a deleted source in again, and says when its item appears. */
export async function bringBack(
  gateway: Gateway,
  source: { readonly family: string; readonly sourceId: string }
): Promise<Returned["state"]> {
  const answer = await gateway.request<Returned>({
    path: `/v1/library/sources/${source.family}/${encodeURIComponent(source.sourceId)}/return`,
    method: "POST",
  })
  if (answer === undefined) throw new Error("The answer was empty.")
  return answer.state
}
