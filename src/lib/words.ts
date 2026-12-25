/** The words for a value of the server. An unknown value stays as it is. */
export const wordsFor = (
  words: ReadonlyMap<string, string>,
  value: string
): string => words.get(value) ?? value
