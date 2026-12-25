import { describeServiceFailure } from "@/lib/service-failure"
import type { ArchiveReads, ArchiveTypes } from "./archive-source"

/** What the pages say differently for each archive. */
export interface ArchiveWords {
  /** The provider in the routes of an upload and in its capability. */
  readonly id: "chatgpt" | "claude"
  /** The provider, and the author of the answers. */
  readonly name: string
  readonly address: string
  /** What to know about the files of an export, after a space, or nothing. */
  readonly exportNote: string
  /** The lists in their order. The first one is at the address itself. */
  readonly views: readonly string[]
  /** The kinds of parts that were said to the reader. The others are folded. */
  readonly saidKinds: ReadonlySet<string>
  readonly kinds: ReadonlyMap<string, string>
  /** A sentence that stands before the text of a kind. */
  readonly kindNotes: ReadonlyMap<string, string>
  readonly acquisitions: ReadonlyMap<string, string>
}

/** One archive: its reads and its words. */
export interface Archive<Types extends ArchiveTypes = ArchiveTypes> {
  readonly reads: ArchiveReads<Types>
  readonly words: ArchiveWords
}

/** One sentence for a failed read of an archive. */
export const describeArchive =
  ({ name }: Pick<ArchiveWords, "name">) =>
  (failure: unknown, fallback: string) =>
    describeServiceFailure(failure, { service: `${name} Archive`, fallback })

export const conversationTitle = ({
  title,
}: {
  readonly title: string | null
}) => title ?? "Untitled conversation"
export const projectTitle = ({ title }: { readonly title: string | null }) =>
  title ?? "Untitled project"
