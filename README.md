# Ratatoskr Web

`ratatoskr-web` is the browser client for Ratatoskr. It is the surface on which a user reads,
searches, organizes, and operates their own archive: articles, GitHub repositories, X, Instagram and
Threads sources, ChatGPT and Claude exports, Git Vault snapshots, and the operations that produced
them.

> **Status:** active development. The typed Edge gateway, authenticated shell, capability gating,
> search and the reader, collections and tags, the GitHub catalog, Git Vault, the Claude archive, fixture-backed views of the other archive data, capture with operation
> tracking, notes and site administration views, owner-only operational inspectors, public status page, and Playwright accessibility suite
> are in the tree. `docs/IMPLEMENTATION_PLAN.md` distinguishes live
> API integrations from fixture-backed slices and unbuilt work.

> [!IMPORTANT]
> **Ratatoskr is in development.** No database holds data that has to survive a schema change.
> While this status holds, these two rules replace what the documents below plan:
>
> - the API and the database keep their first version. There is no `v2` and no later major
>   version.
> - the database has no migrations. One schema definition exists, and a schema change edits it in
>   place.
>
> Only the repository owner changes this status.

This repository reuses the `ratatoskr-web` name from the retired client of the first Ratatoskr
generation. It shares no history and no code with it. The archive of the retired client was deleted.

## Role in Ratatoskr

Mobile and the browser extension are capture surfaces first. Web is the opposite: it is the surface
where the archive is read and administered. It answers questions the capture clients deliberately do
not:

> What is in the archive, what happened to it, and is the backup of it real?

Web is a client of one boundary only — the public Edge API of `ratatoskr-platform`. It holds no
domain logic that a service already owns, and it reaches no service, database, object store, or
message bus directly.

```text
ratatoskr-web  ->  ratatoskr-platform (Edge API)  ->  every other service
```

`ratatoskr-contracts` is the second dependency, and it is a build-time one: the API types this
client compiles against are generated from the contract, never hand-written from an observed
response.

## Core responsibilities

- unified search across articles, repositories, social sources, and AI archives;
- reader and detail views with provenance, warnings, and extraction quality visible;
- questions to the own library, answered beside the passages that they cite;
- collections, tags, and manual curation;
- capture by URL or PDF file, and capture review for what the other clients queued;
- GitHub catalog: tracked repositories, stars, lists, watches, and desired backup state;
- Git Vault: snapshots, integrity results, and restore verification evidence;
- operation monitoring — accepted, running, completed with warnings, failed;
- account, session, and paired-device management;
- connected provider accounts, their scopes, and their revocation;
- operational views for one self-hosted deployment: schedules, queues, storage, service health, and what the models cost.

## Non-goals

- Extraction, analysis, embedding, or ranking. Those belong to `ratatoskr-extractor` and
  `ratatoskr-knowledge`, and the client renders their results rather than reproducing them.
- Provider synchronization. The connectors own it.
- Direct NATS, PostgreSQL, or BlobStore access.
- A second authorization model. Platform decides; the client renders capability, and never grants
  itself a view by hiding a button.
- Multi-tenant administration. The deployment target is one machine and one household.
- A public content site. Every view except the status page is behind authentication.

## Repository structure

```text
ratatoskr-web/
├── src/
│   ├── app/           # router, navigation registry, gated routes, error boundary
│   ├── api/           # generated contract types, fetch gateway, query keys
│   ├── auth/          # session boot, the auth provider, what the tabs share
│   ├── capabilities/  # capability discovery and the gating rule
│   ├── features/      # one directory per surface, such as search, reader, notes and sites
│   ├── components/    # shell, wrappers, and the vendored UI directories
│   └── lib/           # the class-name helper
├── openapi/           # the pinned Platform contract and its digest lock
├── scripts/           # contract check, AIcss installer, mock Platform
├── e2e/
└── docs/
```

Feature directories own their states and tests; generated UI and API files stay behind their
documented boundaries.

[`DESIGN.md`](DESIGN.md) is the authority on the visual identity — palette, type scale, shape,
surfaces — and its values are tokens in `src/index.css`.

The framework, build tool, component base, and icon policy are decided and recorded:
[ADR-0001](docs/adr/0001-framework-and-build.md),
[ADR-0002](docs/adr/0002-shadcn-base-ui.md) and
[ADR-0003](docs/adr/0003-icons.md). `DEVELOPMENT.md` carries the version table and the command
list, and [`docs/UI_COMPONENTS.md`](docs/UI_COMPONENTS.md) the rules for components, icons, licences,
design skills and audits.

## Contract-generated API client

The client does not hand-write request or response types. The Platform API contract is pinned by
digest, the types are generated from it, and a drift between the pinned contract and the generated
file is a build failure rather than a runtime surprise.

```text
ratatoskr-contracts  ->  pinned digest  ->  generated types  ->  typed fetch gateway
```

The workspace plans a `ws drift` view over the same digest, so that a contract change that this
repository has not regenerated against is visible there before it is visible to a user.

## Capability-driven rendering

A self-hosted deployment does not run every service. A user may have no X account connected, no
GitHub token, and no Git Vault storage attached. The client asks Platform what is available and
renders accordingly: for an authenticated session it reads the capability document from
`GET /v1/capabilities`, navigation renders from a feature registry filtered through one typed
gating rule, and routes sit behind the same rule — so a deep link into something this deployment
cannot honour meets an explained absence rather than a broken view.

Rules:

- an absent capability produces an explained absence, not a dead control;
- a present capability that the user has not configured produces a path to configure it;
- the client never infers a capability from a 404, a timeout, or an empty list;
- a failed capability read renders its own retryable state and decides nothing about what exists;
- hiding a control is a presentation decision and is never the enforcement of a permission.

## Operation progress

Capture and backup are asynchronous. Web tracks them through the public operation API and streams
updates rather than polling a detail endpoint in a loop.

```text
Accepted
Resolving source
Extracting content
Analysing
Stored
Completed with warnings
Failed — retry available
```

A stream that drops falls back to polling and says so. The client never infers completion from
elapsed time, and it never reports success it has not been told about.

## Authentication and session

- boot probes the session through an authenticated read before any route renders; the decision is
  authenticated, unauthenticated, or backend-unreachable, each with its own designed surface;
- the user signs in with a one-time code from the Telegram bot, and the session is an `HttpOnly`
  cookie that no script can read ([ADR-0013](docs/adr/0013-browser-session-cookie.md));
- the client and the API have one origin, through nginx in a deployment and through the Vite proxy in
  development;
- an open tab refreshes the session once a day, and at most one tab at a time does it;
- sign-out asks first and ends the session at the server and in every tab. It claims nothing until the
  server has confirmed it;
- provider tokens are never delivered to the browser at all;
- `/sessions` lists every session and ends the `site_owner` sessions. Ending the other sessions is not
  built;
- `/devices` creates a pairing code for the browser extension or the mobile app, lists the paired
  devices and revokes one;
- `/passkeys` adds a passkey after a recent sign-in, lists the passkeys and removes one, where the
  deployment has them. The one-time code stays the first sign-in and the recovery.

## Truthfulness invariants

1. The client renders provenance it was given and never invents authority for a record.
2. An explicit capture is never presented as a native provider Saved state.
3. Extraction warnings and partial results stay visible; a degraded record is not shown as clean.
4. A backup is reported verified only when the restore verification says so.
5. An error distinguishes offline, unauthenticated, revoked, unsupported, and failed, because the
   recovery differs for each.
6. A destructive action names what it deletes and cannot be reached by a single unconfirmed click.
7. Private URLs, note text, and search queries do not enter telemetry or diagnostics.
8. A capability the deployment lacks is explained, not silently removed.

## Accessibility and the reading surface

This client is read first and clicked second. Long-form reading, keyboard-only search, and legible
density are requirements rather than polish:

- every interactive control reachable and operable by keyboard;
- visible focus, and a skip path into the main region;
- contrast and type scale that survive a long article in both themes;
- no meaning carried by color alone, which matters for provenance and warning badges;
- motion honors the reduced-motion preference.

## Initial milestones

1. ~~Scaffold the project, lint, typecheck, test, build, and `ci.yml`.~~ Done.
2. ~~Generate the API client from the pinned contract and fail the build on drift.~~ Done.
3. ~~Implement session boot, refresh, protected shell, and sign-out.~~ Done: boot gate, protected
   shell with lazy routes, sign-in with the code of the bot, a daily refresh, and a sign-out that
   revokes at the server.
4. ~~Implement search and the article reader against a local Platform.~~ Done against the mock
   Platform. The API gives no extraction warnings yet, so the reader shows none.
5. ~~Add collections and tags.~~ Done against the mock Platform.
6. ~~Add operation tracking with streaming and a polling fallback.~~ Done, with capture by URL
   and of a PDF file.
7. ~~Add the GitHub catalog and Git Vault views, including restore verification evidence.~~ Done
   against the mock Platform. A repository can be starred and tracked, and both can be undone.
8. Add social and AI-archive browsing with truthful provenance. The Claude archive, Threads,
   Instagram and X read live routes. Threads and Instagram also take a data export. The ChatGPT archive reads live routes too, and so do the digests of Telegram channels. The page of the RSS and Atom feeds waits for the capability `feeds.manage`, which Platform does not publish yet.
9. Add settings: devices, sessions, provider accounts, and revocation. The session list is live and
   ends site sessions, devices and passkeys are live, and `/connections` shows the GitHub account.
   The other provider accounts have no route yet.
10. Add operational views, the public status page, accessibility hardening, and workspace
    integration. The browser surfaces and repository tests are implemented; the workspace changeset
    owns the composed-profile smoke and compatible repository pins.
11. ~~Add the Obsidian vault views and the site administration views, with the consent page of a site
    sign-in.~~ Done against the mock Platform. Some notes routes are not in the pinned contract yet.

## Workspace integration

The workspace pins this repository with compatible `ratatoskr-platform` and
`ratatoskr-contracts` revisions. Web remains last in rollout order and first in rollback order,
because a client may depend on a deployed contract but nothing deployed depends on the client.
Repository browser tests use the local mock Platform; the sibling workspace changeset owns the
isolated Compose smoke. Neither path targets a live deployment.

## Project status

This README describes both the current client and its boundaries. See `DEVELOPMENT.md` for the
toolchain and gate, `docs/IMPLEMENTATION_PLAN.md` for shipped and pending slices, and
`docs/ACCESSIBILITY_CHECKLIST.md` for the committed accessibility evidence.
