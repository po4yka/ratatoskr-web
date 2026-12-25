import type { components } from "@/api/generated/schema"
import { capabilitiesWith } from "./github-fixtures"
import { renderLibrary, type Answers } from "./library-fixtures"
import instagramExportsExample from "./platform-examples/instagram/data-exports.json"
import instagramPostExample from "./platform-examples/instagram/post.json"
import instagramPostsExample from "./platform-examples/instagram/posts.json"
import threadsExportsExample from "./platform-examples/threads/data-exports.json"
import threadsPostExample from "./platform-examples/threads/post.json"
import threadsPostsExample from "./platform-examples/threads/posts.json"
import xPostExample from "./platform-examples/x/post.json"
import xPostsExample from "./platform-examples/x/posts.json"

type Schemas = components["schemas"]

// The answers that Platform keeps as examples of the services.
const instagramPost: Schemas["InstagramPost"] = instagramPostExample
const instagramPosts: Schemas["InstagramListedPostPage"] = instagramPostsExample
const instagramExports: Schemas["InstagramDataExportPage"] =
  instagramExportsExample
const threadsPost: Schemas["ThreadsPost"] = threadsPostExample
const threadsPosts: Schemas["ThreadsListedPostPage"] = threadsPostsExample
const threadsExports: Schemas["ThreadsDataExportPage"] = threadsExportsExample
const xPost: Schemas["XPost"] = xPostExample
const xPosts: Schemas["XListedPostPage"] = xPostsExample

export const social = {
  threads: { post: threadsPost, posts: threadsPosts, exports: threadsExports },
  instagram: {
    post: instagramPost,
    posts: instagramPosts,
    exports: instagramExports,
  },
  x: { post: xPost, posts: xPosts },
}
export type Provider = keyof typeof social

export const routesOf = (provider: Provider) => ({
  posts: `GET /v1/${provider}/posts`,
  post: `GET /v1/${provider}/posts/${social[provider].post.source_id}`,
  exports: `GET /v1/${provider}/data-exports`,
  analysis: `GET /v1/library/sources/social/${social[provider].post.source_id}/analysis`,
})
const none = { items: [], next_cursor: null }

function mount(
  path: string,
  { provider, answers }: { provider: Provider; answers: Answers }
) {
  const routes = routesOf(provider)
  return renderLibrary(path, {
    "GET /v1/capabilities": () => capabilitiesWith(provider),
    [routes.posts]: () => social[provider].posts,
    [routes.post]: () => social[provider].post,
    ...(provider === "x" ? {} : { [routes.exports]: () => none }),
    ...answers,
  })
}

/** Mount the list of a provider, in a deployment that has this service only. */
export const renderSocial = (provider: Provider, answers: Answers = {}) =>
  mount(`/social/${provider}`, { provider, answers })

/** Mount the page of the example post of a provider. */
export const renderPost = (provider: Provider, answers: Answers = {}) =>
  mount(`/social/${provider}/${social[provider].post.source_id}`, {
    provider,
    answers,
  })
