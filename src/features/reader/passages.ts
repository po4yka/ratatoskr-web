import type { DocumentBlock } from "./document-blocks"

/** The id of the element of a block. The id of the source stays out of the page. */
export const passageElementId = (index: number) => `passage-${index}`

/** Move the focus, and with it the page, to a block that is loaded. */
export function goToPassage(
  blocks: readonly DocumentBlock[],
  blockId: string
): void {
  const index = blocks.findIndex(({ id }) => id === blockId)
  document.getElementById(passageElementId(index))?.focus()
}
