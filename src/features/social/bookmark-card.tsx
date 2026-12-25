import { Card } from "@/components/card"
import { Fact, Facts } from "@/components/facts"
import { When } from "@/features/sessions/site-session-group"
import type { Post, Provider } from "./social-source"
import { bookmarkOf, goneText } from "./social-words"

/** What the scans saw of a bookmark. None of the times is that of saving. */
export function BookmarkCard({
  post,
  provider: { name },
}: {
  readonly post: Post
  readonly provider: Provider
}) {
  const bookmark = bookmarkOf(post)
  if (bookmark === null) return null
  const { first_observed_saved_at, last_observed_saved_at } = bookmark
  const { observed_removed_at } = bookmark
  return (
    <Card title="Bookmark">
      <p className="text-body">
        {`${name} does not say when you saved it. These are the times of the scans that saw it.`}
      </p>
      {observed_removed_at === null ? null : (
        <p className="text-body">{goneText(name)}</p>
      )}
      <Facts>
        <Fact name="First seen by a scan">
          <When none="Not known" value={first_observed_saved_at} />
        </Fact>
        <Fact name="Last seen by a scan">
          <When none="Not known" value={last_observed_saved_at} />
        </Fact>
        {observed_removed_at === null ? null : (
          <Fact name="Seen as removed">
            <When none="Not known" value={observed_removed_at} />
          </Fact>
        )}
      </Facts>
    </Card>
  )
}
