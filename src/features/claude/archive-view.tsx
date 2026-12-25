import type { ReactNode } from "react"
import { Link } from "react-router"
import { ARCHIVE, upstreamText } from "./claude-words"

const VIEWS = [
  ["Conversations", ARCHIVE],
  ["Projects", `${ARCHIVE}/projects`],
  ["Artifacts", `${ARCHIVE}/artifacts`],
  ["Imports", `${ARCHIVE}/imports`],
] as const

export type View = (typeof VIEWS)[number][0]

/** One of the four lists of the archive, with the way to the others. */
export function ArchiveView({
  view,
  children,
}: {
  readonly view: View
  readonly children: ReactNode
}) {
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-heading-sm font-semibold">{`Claude: ${view}`}</h1>
      <nav aria-label="Claude archive">
        <ul className="flex flex-wrap gap-4">
          {VIEWS.map(([name, address]) => (
            <li key={name}>
              <Link
                aria-current={name === view ? "page" : undefined}
                className="inline-flex min-h-7 items-center text-body underline-offset-4 hover:underline aria-[current]:font-semibold aria-[current]:underline"
                to={address}
              >
                {name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {children}
    </section>
  )
}

/** The state at Claude, when it is another than the usual one. */
export function UpstreamNote({ state }: { readonly state: string }) {
  return state === "present" ? null : (
    <p className="text-caption break-words text-muted-foreground">
      {upstreamText(state)}
    </p>
  )
}
