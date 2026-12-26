import { webAddress } from "@/lib/web-address"

/** A text that leads to a page of somebody else, if its address is of the web. */
export function WebLink({
  address,
  children,
}: {
  readonly address: string
  readonly children: string
}) {
  const href = webAddress(address)
  return href === null ? (
    <span className="wrap-anywhere">{children}</span>
  ) : (
    <a
      className="inline-block min-h-6 max-w-full wrap-anywhere underline underline-offset-4"
      href={href}
      rel="noreferrer noopener"
      target="_blank"
    >
      {children}
    </a>
  )
}
