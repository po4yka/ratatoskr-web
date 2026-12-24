import { createElement, Fragment } from "react"
import { passageElementId } from "./passages"
import {
  listTree,
  type BlockContent,
  type DocumentBlock,
  type ListNode,
} from "./document-blocks"

type Of<Kind extends BlockContent["kind"]> = Extract<
  BlockContent,
  { kind: Kind }
>

function Items({
  nodes,
  ordered,
}: {
  readonly nodes: readonly ListNode[]
  readonly ordered: boolean
}) {
  const List = ordered ? "ol" : "ul"
  return (
    <List
      className={`flex flex-col gap-2 pl-6 ${ordered ? "list-decimal" : "list-disc"}`}
    >
      {nodes.map((node, index) => (
        <li key={index}>
          {node.text}
          {node.children.length === 0 ? null : (
            // The contract tells only of the top level whether it is ordered.
            <Items nodes={node.children} ordered={false} />
          )}
        </li>
      ))}
    </List>
  )
}

function Table({ table: { header, rows } }: { readonly table: Of<"table"> }) {
  if (rows.length === 0) return <p>The table has no rows.</p>
  return (
    <div
      aria-label="Table"
      className="overflow-x-auto outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      role="region"
      tabIndex={0}
    >
      <table className="border-collapse text-body">
        {header.length === 0 ? null : (
          <thead>
            <tr>
              {header.map((cell, index) => (
                <th
                  className="border border-border px-3 py-1.5 text-left font-semibold"
                  key={index}
                  scope="col"
                >
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, column) => (
                <td className="border border-border px-3 py-1.5" key={column}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Code({ code: { language, text } }: { readonly code: Of<"code"> }) {
  return (
    <figure className="flex flex-col gap-1">
      {language === null ? null : (
        <figcaption className="text-caption text-muted-foreground">
          {language}
        </figcaption>
      )}
      <pre
        aria-label="Code"
        className="overflow-x-auto rounded-lg border border-border bg-card p-3 font-mono text-body outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        role="region"
        tabIndex={0}
      >
        <code>{text}</code>
      </pre>
    </figure>
  )
}

/** The page has the levels 1 and 2 for itself. */
const headingTag = (level: number) =>
  `h${Math.min(6, Math.max(3, Math.trunc(level) + 2))}`

const ROLES: Readonly<Record<string, string>> = {
  user: "User",
  assistant: "Assistant",
  system: "System",
  tool: "Tool",
}

const roleName = (role: string) =>
  Object.hasOwn(ROLES, role) ? ROLES[role] : "Unknown sender"

const PLAIN = "break-words whitespace-pre-wrap"

// eslint-disable-next-line complexity -- one case for each kind of the contract.
function Content({ content }: { readonly content: BlockContent }) {
  switch (content.kind) {
    case "heading":
      return createElement(
        headingTag(content.level),
        { className: "mt-3 text-subheading font-semibold break-words" },
        content.text
      )
    case "paragraph":
      return <p className="break-words">{content.text}</p>
    case "quote":
      return (
        <blockquote className={`border-l-2 border-foreground pl-4 ${PLAIN}`}>
          {content.text}
        </blockquote>
      )
    case "markdown":
      return <p className={PLAIN}>{content.text}</p>
    case "message":
      return (
        <div className="flex flex-col gap-1">
          <p className="text-caption font-medium text-muted-foreground">
            {roleName(content.role)}
          </p>
          <p className={PLAIN}>{content.text}</p>
        </div>
      )
    case "code":
      return <Code code={content} />
    case "list":
      return <Items nodes={listTree(content.items)} ordered={content.ordered} />
    case "table":
      return <Table table={content} />
    case "other":
      return content.text === null ? (
        <p className="text-muted-foreground">
          This client cannot show this kind of block.
        </p>
      ) : (
        <p className={PLAIN}>{content.text}</p>
      )
  }
}

/** The blocks, with a note wherever the analysis starts or stops to see them. */
export function Blocks({
  blocks,
}: {
  readonly blocks: readonly DocumentBlock[]
}) {
  return blocks.map(({ inContext, content }, index) => (
    <Fragment key={index}>
      {inContext === (blocks[index - 1]?.inContext ?? true) ? null : (
        <p className="border-t border-border pt-3 text-caption text-muted-foreground">
          {inContext
            ? "The analysis saw the text again from here."
            : "The analysis did not see the text from here."}
        </p>
      )}
      <div
        className="rounded-sm outline-none focus:ring-3 focus:ring-ring/50"
        id={passageElementId(index)}
        tabIndex={-1}
      >
        <Content content={content} />
      </div>
    </Fragment>
  ))
}
