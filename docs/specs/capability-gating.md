# Capability gating

How the client learns what a deployment offers, and what it shows for a feature that the deployment does not have.

## The capability document

- With a session, the client reads `GET /v1/capabilities` through the gateway. This document is the only basis for gating. Without a session it reads the route only once, at the start, to learn whether a session stands ([session-auth.md](session-auth.md)).
- A read that fails, or an answer without a body, is its own state. The client then holds no document and says that it cannot decide. It offers a retry and never derives a set of capabilities from a failure.
- When the browser comes back online after a failed read, the client reads the document again. When it comes back online during a read that then fails, the client reads once more, and only once for that return. If it already holds a document, it keeps it.

## The rule

- Each feature declares at most one capability, from the closed list in `src/capabilities/vocabulary.ts`. A name outside that list is a compile error.
- A feature whose routes belong to one service behind Platform declares that service instead. It is there when `services` of the document has a section with its name. Platform sends a section for each service that the deployment routes. The names are a closed table in Platform; the client uses `claude`, `github`, `instagram`, `threads`, `vault` and `x`.
- A stale section counts as there. The request itself tells whether the service answers now.
- The ChatGPT archive still declares a name that Platform never sends, because it shows fixtures. No deployment shows it.
- One function gives one verdict for each feature:

| Verdict | When |
|---|---|
| Available | The feature needs nothing, or the document has the capability or the service |
| Pending | The read has not answered yet |
| Undecidable | The read failed and no document is held |
| Unavailable | The document does not have the capability or the service. The verdict names it |

- A feature without a requirement is available in every state. An empty document makes every other feature unavailable.
- A name in the document that the client does not know has no effect.

## Navigation

- The navigation shows an entry only when its verdict is available. No disabled control takes the place of a missing entry.
- Entries without a requirement show in every state.
- Operations, schedules and audit each have their own capability: `platform.operations.inspect`, `platform.schedules.inspect` and `platform.audit.inspect`. There is no shared owner flag.

## Direct links

A direct visit passes the same gate as a click:

| Verdict | Page |
|---|---|
| Available | The view |
| Pending | A loading state |
| Undecidable | An explanation and a retry. A successful retry opens or refuses the page |
| Unavailable | An explanation that this deployment does not offer it, inside the shell |

- The unavailable page is not the "not found" page, an offline state or a refusal by Platform.
- When Platform answers `forbidden` later, the page shows the refusal and no earlier data.

Tests: `src/capabilities/gating.test.ts`, `src/capabilities/capabilities-context.test.tsx`, `src/capabilities/capabilities-reconnect.test.tsx`, `src/components/shell/nav-gating.test.tsx`, `src/app/capability-route.test.tsx`, `src/app/github-route.test.tsx`, `src/app/ops-route.test.tsx`.
