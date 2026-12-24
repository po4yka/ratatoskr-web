import { isRecord, listOf, textOf, textsOf } from "./open-values"
import type { LibraryBlock } from "./reader-source"

export interface ListItem {
  readonly depth: number
  readonly text: string
}

/** What a block shows. `other` is a kind that this client does not know. */
export type BlockContent =
  | { readonly kind: "heading"; readonly level: number; readonly text: string }
  | { readonly kind: "paragraph" | "quote"; readonly text: string }
  | { readonly kind: "markdown"; readonly text: string }
  | { readonly kind: "message"; readonly role: string; readonly text: string }
  | {
      readonly kind: "code"
      readonly language: string | null
      readonly text: string
    }
  | {
      readonly kind: "list"
      readonly ordered: boolean
      readonly items: readonly ListItem[]
    }
  | {
      readonly kind: "table"
      readonly header: readonly string[]
      readonly rows: readonly (readonly string[])[]
    }
  | { readonly kind: "other"; readonly text: string | null }

export interface DocumentBlock {
  readonly id: string
  readonly inContext: boolean
  readonly content: BlockContent
}

/** One block of the server, whose long text, items or rows came in entries. */
type Entries = readonly [LibraryBlock, ...LibraryBlock[]]

function joinEntries(entries: readonly LibraryBlock[]): Entries[] {
  const blocks: [LibraryBlock, ...LibraryBlock[]][] = []
  let open = false
  for (const entry of entries) {
    const last = blocks.at(-1)
    if (open && last?.[0].block_id === entry.block_id) last.push(entry)
    else blocks.push([entry])
    open = entry.continues
  }
  return blocks
}

const textIn = (entries: Entries) =>
  entries.map((entry) => textOf(entry.text) ?? "").join("")

const itemsIn = (entries: Entries): ListItem[] =>
  entries
    .flatMap((entry) => listOf(entry.items))
    .filter(isRecord)
    .map(({ depth, text }) => ({
      depth: Number(depth) || 0,
      text: textOf(text) ?? "",
    }))

const READERS: Readonly<Record<string, (entries: Entries) => BlockContent>> = {
  heading: (entries) => ({
    kind: "heading",
    level: Number(entries[0].level) || 1,
    text: textIn(entries),
  }),
  paragraph: (entries) => ({ kind: "paragraph", text: textIn(entries) }),
  quote: (entries) => ({ kind: "quote", text: textIn(entries) }),
  markdown: (entries) => ({ kind: "markdown", text: textIn(entries) }),
  message: (entries) => ({
    kind: "message",
    role: textOf(entries[0].role) ?? "unknown",
    text: textIn(entries),
  }),
  code: (entries) => ({
    kind: "code",
    language: textOf(entries[0].language),
    text: textIn(entries),
  }),
  list: (entries) => ({
    kind: "list",
    ordered: entries[0].ordered === true,
    items: itemsIn(entries),
  }),
  table: (entries) => ({
    kind: "table",
    header: textsOf(entries[0].header),
    rows: entries.flatMap((entry) => listOf(entry.rows)).map(textsOf),
  }),
}

function contentOf(entries: Entries): BlockContent {
  const { kind } = entries[0]
  if (Object.hasOwn(READERS, kind)) return READERS[kind](entries)
  return { kind: "other", text: textIn(entries) || null }
}

/** The blocks of the entries that are loaded, in reading order. */
export function documentBlocks(
  entries: readonly LibraryBlock[]
): DocumentBlock[] {
  return joinEntries(entries).map((block) => ({
    id: block[0].block_id,
    inContext: block[0].in_context,
    content: contentOf(block),
  }))
}

export interface ListNode {
  readonly text: string
  readonly children: ListNode[]
}

/**
 * The items as a tree. Depths can skip a level, so an item goes under the last
 * one that is less deep.
 */
export function listTree(items: readonly ListItem[]): readonly ListNode[] {
  const root: ListNode[] = []
  const path: { depth: number; children: ListNode[] }[] = []
  for (const { depth, text } of items) {
    while (path.length > 0 && path[path.length - 1].depth >= depth) path.pop()
    const node: ListNode = { text, children: [] }
    const parent = path.at(-1)?.children ?? root
    parent.push(node)
    path.push({ depth, children: node.children })
  }
  return root
}
