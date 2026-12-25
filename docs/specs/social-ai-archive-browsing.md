# ChatGPT archive browsing

The page for imported ChatGPT archives (`/archives/chatgpt`). It works on fixture data today.

## Availability

- ChatGPT has a capability. Platform does not send its name, so no deployment shows the page today. Without it, there is no navigation entry, and a direct link explains that the deployment does not offer the page. See [capability-gating.md](capability-gating.md).
- The Claude archive and the posts of Threads, Instagram and X have real routes and their own specs: [claude-archive.md](claude-archive.md) and [social-posts.md](social-posts.md).
- The page shows fixed fixture data, says that the live integration is pending, and sends no request. Planned: the live data.
- Known gap: the route in `src/app/router.tsx` does not pass the provider to the page. In the running client the page therefore says that the archive was not found. The views below work where a route has a `:provider` part, as in the tests.

## ChatGPT archive

- The list shows each import with its outcome and its completeness. An incomplete import shows its named gaps and never looks complete. The projects are listed by title.
- A conversation shows its messages in the supplied order, with text, code and attachment parts.
- Nothing that is missing is invented: no message, project or completeness.
- Planned: conversations grouped under their projects, and links from the list to conversations. Today they open only by their address.

Tests: `src/features/social-ai-archive/ai-archive-page.test.tsx`, `src/components/shell/nav-gating.test.tsx`.
