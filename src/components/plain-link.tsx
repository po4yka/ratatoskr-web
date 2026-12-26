import { Link } from "react-router"

/** A link inside a page. */
export function PlainLink({
  to,
  describedBy,
  children,
}: {
  readonly to: string
  /** The id of what the link is about, when its own words do not say it. */
  readonly describedBy?: string
  readonly children: string
}) {
  return (
    <Link
      aria-describedby={describedBy}
      className="inline-flex min-h-7 items-center self-start text-body underline underline-offset-4"
      to={to}
    >
      {children}
    </Link>
  )
}
