import { useParams } from "react-router"
import { CursorList } from "@/components/cursor-list"
import { Entry } from "@/components/entry"
import { useCursorList } from "@/lib/use-cursor-list"
import { DataExports } from "./data-exports"
import { ExportImport } from "./export-import"
import { PostPage } from "./post-page"
import type { ListedPost, Provider } from "./social-source"
import {
  availabilityText,
  bookmarkOf,
  describeSocialFailure,
  goneText,
  methodText,
  NO_TEXT,
  postTitle,
} from "./social-words"
import { useSocialSource } from "./use-social-source"

function PostEntry({
  provider,
  post,
}: {
  readonly provider: Provider
  readonly post: ListedPost
}) {
  const { source_id, excerpt, acquisition, availability } = post
  return (
    <Entry
      title={postTitle(post)}
      to={`/social/${provider.id}/${encodeURIComponent(source_id)}`}
    >
      {excerpt === null ? (
        <p className="text-body text-muted-foreground">{NO_TEXT}</p>
      ) : (
        <p className="text-body break-words">{excerpt}</p>
      )}
      <p className="text-caption break-words text-muted-foreground">
        {`${methodText(acquisition.method)} · At ${provider.name}: ${availabilityText(availability.state).toLowerCase()}`}
      </p>
      {bookmarkOf(post)?.observed_removed_at == null ? null : (
        <p className="text-caption">{goneText(provider.name)}</p>
      )}
    </Entry>
  )
}

function Posts({ provider }: { readonly provider: Provider }) {
  const list = useCursorList(useSocialSource(provider).posts)
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-heading-sm font-semibold">{provider.name}</h1>
      <CursorList
        describe={(failure) =>
          describeSocialFailure(provider)(failure, "The posts could not load.")
        }
        empty={`Your archive has no post of ${provider.name} yet. Save one with the browser extension or by its link.`}
        label="Posts"
        list={list}
      >
        {(post) => (
          <PostEntry key={post.source_id} post={post} provider={provider} />
        )}
      </CursorList>
      {provider.id === "x" ? null : (
        <>
          <ExportImport provider={provider} />
          <DataExports provider={provider} />
        </>
      )}
    </section>
  )
}

/** The saved posts of one provider, and one of them by its address. */
export function SocialPage({ provider }: { readonly provider: Provider }) {
  const { postId } = useParams()
  return postId === undefined ? (
    <Posts provider={provider} />
  ) : (
    // Nothing of one post may stay for the next one.
    <PostPage id={postId} key={postId} provider={provider} />
  )
}
