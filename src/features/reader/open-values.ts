/*
 * The contract leaves the fields of a block and the result of an analysis open,
 * because their shape follows from a name beside them. These readers take what
 * is there and nothing else.
 */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

export const textOf = (value: unknown): string | null =>
  typeof value === "string" ? value : null

export const listOf = (value: unknown): readonly unknown[] =>
  Array.isArray(value) ? value : []

export const textsOf = (value: unknown): readonly string[] =>
  listOf(value).filter((entry) => typeof entry === "string")
