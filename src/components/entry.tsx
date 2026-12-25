import type { ReactNode } from "react"
import { Link } from "react-router"

/** An entry of a list that leads to its page. */
export function Entry({
  to,
  title,
  children,
}: {
  readonly to: string
  readonly title: string
  readonly children: ReactNode
}) {
  return (
    <li className="flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-card p-5 shadow-subtle">
      <Link
        className="inline-flex min-h-7 max-w-full items-center self-start text-subheading font-semibold underline-offset-4 hover:underline"
        to={to}
      >
        <span className="min-w-0 break-words">{title}</span>
      </Link>
      {children}
    </li>
  )
}
