import { useCallback } from "react"
import { Card } from "@/components/card"
import { Fact, Facts } from "@/components/facts"
import { RecordPage } from "@/components/record-page"
import { When } from "@/features/sessions/site-session-group"
import { SourceAnalysis } from "@/features/source-analysis/source-analysis"
import { useList } from "@/lib/use-list"
import { webAddress } from "@/lib/web-address"
import { BookmarkCard } from "./bookmark-card"
import type { Post, Provider } from "./social-source"
import {
  authorityText,
  availabilityText,
  bookmarkOf,
  describeSocialFailure,
  HOW_TO_ADD_TEXT,
  methodText,
  NO_TEXT,
  postTitle,
} from "./social-words"
import { useSocialSource } from "./use-social-source"

function PostLink({
  permalink,
  name,
}: {
  readonly permalink: string
  readonly name: string
}) {
  const address = webAddress(permalink)
  // Another address than one of the web is shown and leads nowhere.
  return address === null ? (
    <p className="text-body break-all">{permalink}</p>
  ) : (
    <a
      className="inline-flex min-h-7 items-center self-start text-body underline underline-offset-4"
      href={address}
      rel="noopener noreferrer"
    >
      {`Open the post at ${name}`}
    </a>
  )
}

/** Only Instagram has media, and the contract types no entry of the others. */
function Media({ post }: { readonly post: Post }) {
  if ("relations" in post || "bookmark" in post || post.media.length === 0)
    return null
  return (
    <Card title="Media">
      <ul className="flex flex-col gap-2 text-body">
        {post.media.map(({ type, archived }, index) => (
          <li key={index}>
            {`${type}, ${archived ? "its file is in the archive" : "its file is not in the archive"}`}
          </li>
        ))}
      </ul>
    </Card>
  )
}

function Relations({ post }: { readonly post: Post }) {
  if (!("relations" in post) || post.relations.length === 0) return null
  return (
    <Card title="Refers to">
      <ul className="flex flex-col gap-2 text-body break-words">
        {post.relations.map(({ relation_kind, target_post_id }) => (
          <li
            key={`${relation_kind} ${target_post_id}`}
          >{`${relation_kind}: ${target_post_id}`}</li>
        ))}
      </ul>
    </Card>
  )
}

function Provenance({ post }: { readonly post: Post }) {
  const { author, acquisition, availability, collected_at } = post
  const isBookmark = bookmarkOf(post) !== null
  return (
    <Facts>
      <Fact name={isBookmark ? "Author" : "Author, not confirmed"}>
        {author ?? "Not known"}
      </Fact>
      {"published_at" in post ? (
        <Fact name="Published">
          <When none="Not known" value={post.published_at} />
        </Fact>
      ) : null}
      <Fact name={isBookmark ? "Start of the scan" : "Collected"}>
        <When none="Not known" value={collected_at} />
      </Fact>
      <Fact name="How it was saved">{methodText(acquisition.method)}</Fact>
      <Fact name="Why it is here">
        {authorityText(acquisition.saved_authority)}
      </Fact>
      <Fact name="At the provider">
        {availabilityText(availability.state)}
        {availability.observed_at === null ? null : (
          <>
            {", seen "}
            <When none="at an unknown time" value={availability.observed_at} />
          </>
        )}
      </Fact>
    </Facts>
  )
}

/** One saved post. */
export function PostPage({
  provider,
  id,
}: {
  readonly provider: Provider
  readonly id: string
}) {
  const source = useSocialSource(provider)
  const record = useList(
    useCallback((signal: AbortSignal) => source.post(id, signal), [source, id])
  )
  return (
    <RecordPage
      back={{
        to: `/social/${provider.id}`,
        label: `All posts of ${provider.name}`,
      }}
      describe={describeSocialFailure(provider)}
      missing="Your archive has no post at this address."
      noun="post"
      record={record}
      titleOf={postTitle}
    >
      {(post) => (
        <>
          <Card title="Text">
            <p className="text-body break-words whitespace-pre-wrap">
              {post.text ?? NO_TEXT}
            </p>
            {post.text === null ? (
              <p className="text-body">{HOW_TO_ADD_TEXT}</p>
            ) : null}
            <PostLink name={provider.name} permalink={post.permalink} />
          </Card>
          <Card title="Provenance">
            <Provenance post={post} />
          </Card>
          <BookmarkCard post={post} provider={provider} />
          <Media post={post} />
          <Relations post={post} />
          <Card title="Analysis">
            <SourceAnalysis family="social" sourceId={post.source_id} />
          </Card>
        </>
      )}
    </RecordPage>
  )
}
