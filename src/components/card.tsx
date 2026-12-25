import { useId, type ReactNode } from "react"

/** A part of a page with its heading. */
export function Card({
  title,
  children,
}: {
  readonly title: string
  readonly children: ReactNode
}) {
  const id = useId()
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-subtle"
    >
      <h2 className="text-subheading font-semibold" id={id}>
        {title}
      </h2>
      {children}
    </section>
  )
}
