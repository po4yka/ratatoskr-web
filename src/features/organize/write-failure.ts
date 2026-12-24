import type { HttpApiError } from "@/api/gateway/errors"
import { describeWriteFailure } from "@/lib/request-failure"
import { isNameTaken } from "./organize-source"

export const isGone = (failure: unknown) =>
  (failure as Partial<HttpApiError> | null)?.kind === "not-found"

/** The end of a removal, also when another tab was faster. */
export async function untilGone(removal: Promise<unknown>): Promise<void> {
  try {
    await removal
  } catch (failure) {
    if (!isGone(failure)) throw failure
  }
}

/** One sentence for a failed change of a tag or a collection. */
export function describeOrganizeFailure(
  failure: unknown,
  { thing, ...texts }: { thing: string; refused: string; unknown: string }
): string {
  const { code, status } = (failure ?? {}) as Partial<HttpApiError>
  if (isNameTaken(failure)) return `You already have a ${thing} with this name.`
  if (code === "platform.library.tag_limit_reached")
    return "This document has 100 tags and cannot have more. Take one off first."
  if (status === 404) return `${texts.refused} It is not there any more.`
  return describeWriteFailure(failure, texts)
}
