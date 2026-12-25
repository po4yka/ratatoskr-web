/** One page of a listing whose place is a cursor. */
export interface CursorPage<Item> {
  readonly items: readonly Item[]
  readonly next_cursor?: string | null
}
