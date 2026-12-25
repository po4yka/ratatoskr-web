import { When } from "@/features/sessions/site-session-group"
import { webAddress } from "@/lib/web-address"
import type { CitedSource } from "./digests-source"

function Source({
  source: { channel_username, published_at, public_link },
}: {
  readonly source: CitedSource
}) {
  const address = webAddress(public_link)
  const name = (
    <>
      {`@${channel_username}, `}
      <When none="at an unknown time" value={published_at} />
    </>
  )
  // Another address than one of the web leads nowhere.
  return address === null ? (
    <span className="break-words">{name}</span>
  ) : (
    <a
      className="inline-block min-h-6 max-w-full break-words underline underline-offset-4"
      href={address}
      rel="noreferrer noopener"
      target="_blank"
    >
      {name}
    </a>
  )
}

/** The digest service can have forgotten a post that the text still cites. */
function Unknown({
  count,
  hasOthers,
}: {
  readonly count: number
  readonly hasOthers: boolean
}) {
  if (count === 0) return null
  const more = hasOthers ? "more " : ""
  return (
    <li>
      {count === 1
        ? `1 ${more}post, whose source is not known any more`
        : `${count} ${more}posts, whose sources are not known any more`}
    </li>
  )
}

/** The posts that a part of the text rests on. */
export function Citations({
  citations,
  sources,
}: {
  readonly citations: readonly string[]
  readonly sources: readonly CitedSource[]
}) {
  const cited = new Set(citations)
  const known = sources.filter(({ citation }) => cited.has(citation))
  return (
    <ul
      aria-label="Sources"
      className="flex flex-col gap-1 text-caption text-muted-foreground"
    >
      {known.map((source) => (
        <li key={source.citation}>
          <Source source={source} />
        </li>
      ))}
      <Unknown count={cited.size - known.length} hasOthers={known.length > 0} />
    </ul>
  )
}
