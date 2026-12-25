const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i

/** The value when it can be the id of a record, or null. */
export const uuidOf = (value: string | null): string | null =>
  value !== null && UUID.test(value) ? value : null
