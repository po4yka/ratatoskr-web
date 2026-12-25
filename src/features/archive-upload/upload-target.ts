import type { components } from "@/api/generated/schema"

/** What the form says for one kind of archive. */
export interface UploadTexts {
  readonly heading: string
  /** How to get the file, and what to know before it is sent. */
  readonly what: readonly string[]
  /** About the size and the time. */
  readonly help: string
  readonly tooLarge: string
}

/** One service that takes archives, and how its routes differ from the others. */
export interface UploadTarget {
  /** The provider in the routes and in the key. */
  readonly id: string
  readonly name: string
  readonly base: "/v1/social-exports" | "/v1/ai-archives"
  /** What stands before the last word of its error codes. */
  readonly codes: "platform.social_export" | "platform.ai_archive"
  readonly maxBytes: number
  readonly chunkBytes: number
  readonly texts: UploadTexts
}

/** The same schemas serve both kinds of archives. */
export type UploadSchemas = components["schemas"]

/** The page of an import. Its operation does not name the provider. */
export const importPath = (operation: string, { id }: UploadTarget) =>
  `/operations/${encodeURIComponent(operation)}?provider=${id}`
