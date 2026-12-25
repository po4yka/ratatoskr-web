# Social and AI archive browsing

The pages for saved posts of X (`/social/x`) and imported ChatGPT archives (`/archives/chatgpt`). Both work on fixture data today.

## Availability

- X and ChatGPT each have a capability. Platform does not send these names, so no deployment shows the pages today. Without it, there is no navigation entry, and a direct link explains that the deployment does not offer the page. See [capability-gating.md](capability-gating.md).
- The Claude archive, Threads and Instagram have real routes and their own specs: [claude-archive.md](claude-archive.md) and [social-posts.md](social-posts.md).
- The pages show fixed fixture data, say that the live integration is pending, and send no request. Planned: the live data.
- Known gap: the routes in `src/app/router.tsx` do not pass the provider to the social and archive pages. In the running client these pages therefore say that the provider or the archive was not found. The views below work where a route has a `:provider` part, as in the tests.

## Posts of X

- Each post, in the list and in its detail, has a label for how it was acquired: "Bookmark snapshot", "Explicit capture" or "Import". The label comes only from the supplied value and never from the provider or another field.
- A folder filter appears only when the provider has folders.
- A post links to a document only when the source names one. Without it, the page does not say that an article was extracted.

## ChatGPT archive

- The list shows each import with its outcome and its completeness. An incomplete import shows its named gaps and never looks complete. The projects are listed by title.
- A conversation shows its messages in the supplied order, with text, code and attachment parts.
- Nothing that is missing is invented: no message, project or completeness.
- Planned: conversations grouped under their projects, and links from the list to conversations. Today they open only by their address.

Tests: `src/features/social-ai-archive/social-posts-page.test.tsx`, `src/features/social-ai-archive/ai-archive-page.test.tsx`, `src/components/shell/nav-gating.test.tsx`.
