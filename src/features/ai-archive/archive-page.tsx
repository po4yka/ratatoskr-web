import type { ReactNode } from "react"
import { useParams } from "react-router"
import { PlainLink } from "@/components/plain-link"
import type { ArchiveWords } from "./archive-words"

/** `<address>/<view>`, and `<address>/<view>/<id>` for a record. */
export function ArchivePage({
  words: { name, address },
  lists,
  records,
}: {
  readonly words: ArchiveWords
  readonly lists: ReadonlyMap<string, ReactNode>
  readonly records: ReadonlyMap<string, (id: string) => ReactNode>
}) {
  const { view = "conversations", itemId } = useParams()
  const page =
    itemId === undefined ? lists.get(view) : records.get(view)?.(itemId)
  return (
    page ?? (
      <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
        <h1 className="text-heading-sm font-semibold">
          {`No such page in the ${name} archive`}
        </h1>
        <PlainLink to={address}>All conversations</PlainLink>
      </section>
    )
  )
}
