/** The words for a value of the server. An unknown value stays as it is. */
export const wordsFor = (
  words: ReadonlyMap<string, string>,
  value: string
): string => words.get(value) ?? value

/** A code or the name of a count, which are words with underscores. */
export const spaced = (code: string): string => code.replaceAll("_", " ")
