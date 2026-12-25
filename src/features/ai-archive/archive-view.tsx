import type { ReactNode } from "react"
import { Link } from "react-router"
import type { ArchiveWords } from "./archive-words"

/** One of the lists of an archive, with the way to the others. */
export function ArchiveView({
  words: { name, address, views },
  view,
  children,
}: {
  readonly words: ArchiveWords
  readonly view: string
  readonly children: ReactNode
}) {
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-heading-sm font-semibold">{`${name}: ${view}`}</h1>
      <nav aria-label={`${name} archive`}>
        <ul className="flex flex-wrap gap-4">
          {views.map((other, index) => (
            <li key={other}>
              <Link
                aria-current={other === view ? "page" : undefined}
                className="inline-flex min-h-7 items-center text-body underline-offset-4 hover:underline aria-[current]:font-semibold aria-[current]:underline"
                to={index === 0 ? address : `${address}/${other.toLowerCase()}`}
              >
                {other}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {children}
    </section>
  )
}
