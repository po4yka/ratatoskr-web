import { Link } from "react-router"

/** A link inside a page. */
export function PlainLink({
  to,
  children,
}: {
  readonly to: string
  readonly children: string
}) {
  return (
    <Link
      className="inline-flex min-h-7 items-center self-start text-body underline underline-offset-4"
      to={to}
    >
      {children}
    </Link>
  )
}
