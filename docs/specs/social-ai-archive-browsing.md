# Social and AI archive browsing

The pages for saved social posts (`/social/{provider}`), imported ChatGPT and Claude archives (`/archives/{provider}`) and provider connections (`/connections`). All of them work on fixture data today.

## Availability

- Each provider and the connections page have their own capability. Without it, there is no navigation entry, and a direct link explains that the deployment does not offer the page. See [capability-gating.md](capability-gating.md).
- The pages show fixed fixture data, say that the live integration is pending, and send no request. Planned: the live data.
- Known gap: the routes in `src/app/router.tsx` do not pass the provider to the social and archive pages. In the running client these pages therefore say that the provider or the archive was not found. The views below work where a route has a `:provider` part, as in the tests.

## Social posts

- Each post, in the list and in its detail, has a label for how it was acquired: "Bookmark snapshot", "Explicit capture" or "Import". The label comes only from the supplied value and never from the provider or another field.
- A folder filter appears only when the provider has folders.
- A post links to a document only when the source names one. Without it, the page does not say that an article was extracted.

## AI archives

- The list shows each import with its outcome and its completeness. An incomplete import shows its named gaps and never looks complete. The projects are listed by title.
- A conversation shows its messages in the supplied order, with text, code and attachment parts.
- An artifact shows every supplied version. They are never reduced to one current version.
- Nothing that is missing is invented: no message, project, artifact or completeness.
- Planned: conversations grouped under their projects, and links from the list to conversations and artifacts. Today they open only by their address.

## Backup status

- An item is called "locally backed up" only when its evidence is `verified` and its status is `locally_backed_up`. The text then names the verified evidence. Anything else is "Reference only".
- The authorization or connection state of the provider never changes this result.
- The page shows the status for an artifact. Planned: the same for conversations and projects.

## Connections

- The page shows every connection that the source supplies. Planned: only the providers whose capability the deployment has.
- It links to an OAuth authorization URL only when the source gives one, and to exactly that URL. Otherwise it says that authorization cannot start and shows no disabled button.
- Disconnect asks first, in a dialog that names the provider. A cancel sends nothing, and a confirmation calls the source once. The page then shows the result and does not claim a revocation at the provider.
- Provider tokens, OAuth callbacks and server-side revocation stay outside the browser.

Tests: `src/features/social-ai-archive/social-posts-page.test.tsx`, `src/features/social-ai-archive/ai-archive-page.test.tsx`, `src/features/social-ai-archive/ai-artifact-page.test.tsx`, `src/features/social-ai-archive/backup-status.test.ts`, `src/features/social-ai-archive/connections-page.test.tsx`, `src/components/shell/nav-gating.test.tsx`.
