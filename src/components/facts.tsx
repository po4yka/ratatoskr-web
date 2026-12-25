import type { ReactNode } from "react"

/** Facts with their names. */
export function Facts({ children }: { readonly children: ReactNode }) {
  return <dl className="grid gap-4 sm:grid-cols-2">{children}</dl>
}

export function Fact({
  name,
  children,
}: {
  readonly name: string
  readonly children: ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-caption text-muted-foreground">{name}</dt>
      <dd className="text-body break-words">{children}</dd>
    </div>
  )
}
