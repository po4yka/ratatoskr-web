# Web implementation plan

1. ~~Scaffold the project with lint, typecheck, test, build, and `ci.yml`.~~ Done. React 19,
   TypeScript 6, Vite 8, Tailwind 4, shadcn/ui on Base UI, ESLint, Prettier, Vitest. CSP is not
   set yet: it belongs with the first served page, not with the build.
2. ~~Generate API types from the pinned contract and fail the build on drift.~~ Done. Types are generated from a digest-pinned copy of the platform contract, and `api:check` fails the gate when the pin or the generated output drifts.
3. ~~Build the fetch gateway: refresh, retry, error normalization, and query keys.~~ Done.
4. ~~Implement session boot, the protected shell, sign-out, and the unauthorized state.~~ Done with
   the one-time code of the bot and the cookie session of Platform (ADR-0013). A passkey follows.
5. ~~Implement capability discovery and the gating rules that follow from it.~~ Done. The client
   reads `/v1/capabilities` for authenticated sessions, refreshes on reconnect, and gates
   navigation and routes through one typed rule; an absent capability renders an explained absence,
   a failed read its own retryable state.
6. ~~Implement search and the article reader with provenance and warnings.~~ Done: both read
   the library routes of the pinned contract. These routes carry no extraction warnings yet.
7. ~~Add collections and tags.~~ Done against the library routes of the pinned contract:
   creation, new names, deletion, the order of a collection, the tags of a
   document and the tag filter of the search. The contract has no merge of two
   tags. Nested and smart collections, public links, and collaborators remain
   deferred server-side follow-ups.
8. ~~Add capture by URL and operation tracking with streaming and polling recovery.~~ Done against
   `/v1/captures` and `/v1/operations`. A PDF file goes in chunks to `/v1/captures/files`.
9. ~~Add the GitHub catalog and Git Vault views, including restore verification evidence.~~ The
   GitHub account, catalog and detail views read the `/v1/gh` routes. The Git Vault views
   read `/v1/vault`: the overview, the mirrors with their snapshots, and the restore drills.
   The page of a repository stars and tracks it, and undoes both.
10. ~~Add social and AI-archive browsing with truthful provenance.~~ The Claude archive reads the
    `/v1/claude` routes: conversations with their branches, projects, Artifacts with their versions,
    and imports with their completeness. The posts and the data exports of Threads and Instagram
    read `/v1/threads` and `/v1/instagram`, and an export goes in chunks to `/v1/social-exports`. The posts of X read `/v1/x`.
    The ChatGPT archive reads `/v1/chatgpt`: conversations with their branches, projects and imports.
    The channel digests read `/v1/channel-digests`: channels, a digest on demand, and the digests with their sources.
    The questions to the library read `/v1/library/questions`, and their form waits for `library.ask`.
    The feeds read `/v1/feeds`. No deployment has their page before Platform publishes `feeds.manage`. Connections show
    the GitHub account, the only one with a route.
11. Add settings: sessions, devices, provider accounts, and revocation. Started: `/sessions` lists the
    sessions and ends the `site_owner` ones, `/devices` pairs, lists and revokes devices, and
    `/passkeys` adds, lists and removes passkeys. Ending
    other sessions is not built.
12. ~~Add operational views, the public status page, accessibility hardening, and workspace
    integration.~~ The public `/status` route consumes the anonymous sanitized status endpoint.
    Owner-gated inspectors expose operations, schedules, and the audit trail with explicit loading,
    empty, forbidden, offline, and failure states. The browser gate covers keyboard focus, landmarks,
    serious/critical axe findings, target size, overflow, themes, and narrow viewports. The sibling
    workspace changeset owns the composed-profile smoke.

    `/ops/model-usage` shows the owner the limits and the estimated cost of the paid models.

    Deferred fleet decisions: signals and chat-agent surfaces have no assigned subsystem; EN/RU needs a shared
    localization framework; the command palette and global agent dock remain unimplemented. These
    are not implied by the operational routes shipped here.

13. ~~Add the Obsidian vault views and the site administration views.~~ Done against the mock Platform
    and the workspace changes that own them. Some notes routes are not in the pinned contract yet.

Definition of Done: the client reaches only the Edge API; generated types match the pinned contract;
capability gating is server-driven; every added view has its loading, empty, partial, error,
unauthorized, and offline states; provenance and verification are truthful; destructive actions are
confirmed and idempotent; no user content reaches telemetry; keyboard and contrast hold in both
themes; and the repository and workspace tests pass.
