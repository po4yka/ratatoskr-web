# Owner operational views

Three read-only pages for the owner: operations (`/ops`), schedules (`/ops/schedules`) and audit (`/ops/audit`). Platform decides on every request who may read them.

## All three pages

- Each page reads one bounded page of 20 rows from its generated `/v1/admin/...` route and moves on with the `next_cursor` of the server. The next request carries that cursor. The client never loads everything to filter it.
- Loading, empty, offline, forbidden and failed states look different. An empty answer is not a failure.
- Every failure except a refusal offers a retry. No private answer data is logged.
- When Platform answers `forbidden`, also behind a link that was visible before, the page shows the refusal and no rows.

## Operations

- A row shows the kind, the owner, the times and the exact status. Failed and partly succeeded stay different.
- The only failure detail in a row is the user-safe failure code. The detail page reads one operation and shows its stage, its progress and its user-safe errors. No private diagnostic appears.

## Schedules

- A row shows whether the schedule is enabled, the next due time and the last outcome. A disabled schedule that failed shows both facts.
- A schedule without an outcome is shown as not run yet, never as a success.
- Command payloads and configuration are never shown.

## Audit

- A row shows the action, the outcome, the target, the correlation id, the time and the actor.
- Without an actor, the row says that the actor is unknown and does not name the owner.
- There is no export of payloads.

Tests: `src/features/operations-admin/operations-page.test.tsx`, `src/features/operations-admin/schedules-page.test.tsx`, `src/features/operations-admin/audit-page.test.tsx`, `src/app/ops-route.test.tsx`, `e2e/operational-views.spec.ts`.
