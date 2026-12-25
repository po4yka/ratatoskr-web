import { readFileSync } from "node:fs"

const example = (path) =>
  JSON.parse(
    readFileSync(
      new URL(`../src/test/platform-examples/${path}.json`, import.meta.url)
    )
  )

const account = example("github/account")
const lists = example("github/lists")
const [analyzed, unread] = example("github/repositories").items

function repositories(query) {
  const list = query.get("list_id")
  if (list !== null && !lists.items.some(({ id }) => id === list)) return null
  const relation = query.get("relation")
  const items = [analyzed, unread].filter(
    (item) =>
      (relation === null || item[relation]) &&
      (list === null || item.lists.some(({ id }) => id === list))
  )
  // One on a page, so that "load more" has work to do.
  const start = Number(query.get("cursor") ?? 0)
  return {
    items: items.slice(start, start + 1),
    next_cursor: start + 1 < items.length ? String(start + 1) : null,
  }
}

const claude = Object.fromEntries(
  [
    "artifact",
    "artifact-version",
    "artifact-versions",
    "artifacts",
    "conversation",
    "conversations",
    "imports",
    "messages",
    "project",
    "projects",
  ].map((name) => [name, example(`claude/${name}`)])
)
const [oldVersion] = claude["artifact-versions"].items.slice(-1)
const conversation = `conversations/${claude.conversation.source_id}`
const artifact = `artifacts/${claude.artifact.artifact_id}`

const social = ["threads", "instagram"].flatMap((provider) => {
  const [posts, post, dataExports] = ["posts", "post", "data-exports"].map(
    (name) => example(`${provider}/${name}`)
  )
  return [
    [`/v1/${provider}/posts`, posts],
    [`/v1/${provider}/posts/${post.source_id}`, post],
    [`/v1/${provider}/data-exports`, dataExports],
  ]
})

const xPosts = example("x/posts")
const xPost = example("x/post")
const goneBookmark = {
  ...xPost.bookmark,
  observed_removed_at: "2026-08-19T06:30:05Z",
}
const x = [
  [
    "/v1/x/posts",
    {
      ...xPosts,
      items: xPosts.items.map((item) =>
        item.bookmark === null ? item : { ...item, bookmark: goneBookmark }
      ),
    },
  ],
  ...xPosts.items.map(({ excerpt, ...item }) => [
    `/v1/x/posts/${item.source_id}`,
    item.source_id === xPost.source_id
      ? { ...xPost, bookmark: goneBookmark }
      : { ...item, text: excerpt },
  ]),
]

const gptConversation = example("chatgpt/conversation")
const gptProject = example("chatgpt/project")
const gptMessages = example("chatgpt/messages")
const chatgpt = [
  ["/v1/chatgpt/conversations", example("chatgpt/conversations")],
  [
    `/v1/chatgpt/conversations/${gptConversation.source_id}`,
    // The older alternative, so that it differs from the newest one.
    {
      ...gptConversation,
      current_message_id: gptMessages.items.at(-2).message_id,
    },
  ],
  [
    `/v1/chatgpt/conversations/${gptConversation.source_id}/messages`,
    gptMessages,
  ],
  ["/v1/chatgpt/projects", example("chatgpt/projects")],
  [`/v1/chatgpt/projects/${gptProject.source_id}`, gptProject],
  ["/v1/chatgpt/imports", example("chatgpt/imports")],
]

const mirrors = example("vault/mirrors")
const vault = [
  ["/v1/vault/overview", example("vault/overview")],
  ["/v1/vault/mirrors", mirrors],
  ["/v1/vault/drills", example("vault/drills")],
  ...mirrors.items.flatMap((mirror) => [
    [`/v1/vault/mirrors/${mirror.mirror_id}`, mirror],
    [
      `/v1/vault/mirrors/${mirror.mirror_id}/snapshots`,
      mirror.last_snapshot === null
        ? { items: [], next_cursor: null }
        : example("vault/snapshots"),
    ],
  ]),
]

const records = new Map([
  ...social,
  ...vault,
  ...x,
  ...chatgpt,
  ["/v1/gh/account", account],
  ["/v1/gh/lists", lists],
  ...[analyzed, unread].map((item) => [`/v1/gh/repositories/${item.id}`, item]),
  ["/v1/claude/conversations", { ...claude.conversations, next_cursor: null }],
  [`/v1/claude/${conversation}`, claude.conversation],
  [`/v1/claude/${conversation}/messages`, claude.messages],
  ["/v1/claude/projects", claude.projects],
  [`/v1/claude/projects/${claude.project.source_id}`, claude.project],
  ["/v1/claude/artifacts", claude.artifacts],
  [`/v1/claude/${artifact}`, claude.artifact],
  [`/v1/claude/${artifact}/versions`, claude["artifact-versions"]],
  [
    `/v1/claude/${artifact}/versions/${claude["artifact-version"].version_id}`,
    claude["artifact-version"],
  ],
  [
    `/v1/claude/${artifact}/versions/${oldVersion.version_id}`,
    { ...oldVersion, text: "# Bed\n", next_cursor: null },
  ],
  ["/v1/claude/imports", claude.imports],
])

/** Whether the user gave up every tie, which takes a repository away. */
const isGivenUp = (pathname) =>
  [analyzed, unread].some(
    ({ id, starred, tracked, lists: { length } }) =>
      pathname.endsWith(`/${id}`) && !starred && !tracked && length === 0
  )

/** The answer of a source route, or null for a `404`. */
export function sourceAnswer({ pathname, searchParams }) {
  if (pathname === "/v1/gh/repositories") return repositories(searchParams)
  return isGivenUp(pathname) ? null : (records.get(pathname) ?? null)
}

const analyses = new Map([
  [`repository/${analyzed.source_id}`, analyzed.analysis.finished_at],
  [
    `ai_archive_conversation/${claude.conversation.source_id}`,
    "2026-10-03T08:00:00Z",
  ],
  [
    `ai_archive_conversation/${gptConversation.source_id}`,
    "2026-11-03T08:00:00Z",
  ],
  [`social/${example("threads/post").source_id}`, "2026-08-18T05:30:00Z"],
  [`social/${xPost.source_id}`, "2026-08-18T07:00:00Z"],
])

/** The analysis of a source that has one. */
export function sourceAnalysis(pathname, analysisId) {
  const analyzedAt = analyses.get(
    pathname.replace("/v1/library/sources/", "").replace(/\/analysis$/, "")
  )
  return analyzedAt === undefined
    ? null
    : { analysis_id: analysisId, analyzed_at: analyzedAt, title: null }
}

const repositoriesAtStart = structuredClone([analyzed, unread])

export function resetSources() {
  for (const [index, repository] of [analyzed, unread].entries())
    Object.assign(repository, structuredClone(repositoriesAtStart[index]))
}

/** The preview of a repository, or null for a `404`. */
export function repositoryPreview({ repository_url }) {
  const preview = example("github/repository-actions/preview-answer")
  const repository = [analyzed, unread].find(
    ({ full_name }) => repository_url === `https://github.com/${full_name}`
  )
  return repository === undefined
    ? null
    : {
        ...preview,
        target: {
          canonical_url: repository_url,
          github_repository_numeric_id: repository.github_repository_numeric_id,
          repository_full_name: repository.full_name,
        },
      }
}

/** Does one confirmed action, or null for a repository that is not there. */
export function repositoryAction({ mode, target }) {
  const repository = [analyzed, unread].find(
    ({ github_repository_numeric_id: number }) =>
      number === target.github_repository_numeric_id
  )
  if (repository === undefined) return null
  if (mode === "star") repository.starred = true
  if (mode === "track") repository.tracked = true
  if (mode === "unstar") repository.starred = false
  if (mode === "untrack") {
    repository.tracked = false
    // Both repositories have a star, which keeps them in the backup.
    return example("github/repository-actions/untrack-still-held-answer")
  }
  return example(`github/repository-actions/${mode}-answer`)
}
