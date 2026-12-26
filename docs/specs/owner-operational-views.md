# Owner operational views

Four read-only pages for the owner: operations (`/ops`), schedules (`/ops/schedules`), audit (`/ops/audit`) and model costs (`/ops/model-usage`). Platform decides on every request who may read them.

## All pages

- Operations, schedules and audit each read one bounded page of 20 rows from the generated `/v1/admin/...` route, and move on with the `next_cursor` of the server. The next request carries that cursor. The client never loads everything to filter it.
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

## Model costs

- The page needs `platform.model_usage.inspect` and reads `GET /v1/admin/model-usage?days=N`. `N` is 1 to 92 and is `days` in the address of the page. Without it, or with another value, the page asks for 31. The choice on the page has 7, 31 and 92 days, and the number of the address.
- The page says that the money is an estimate from the configured prices and not a bill, that days and months are in UTC, and that clock times are in the time zone of the reader. It shows the instant of the numbers.
- Each limit shows the used and the allowed money and tokens of the current day and month, when the next day and month begin, its model, its purposes and the work that waits. A use that is at or over its bound says that the limit is reached.
- For `embeddings` the waiting work is the number of analyses without vectors, whatever the reason, and the page names it so.
- A limit or a purpose that the client does not know is shown with its own name.
- Without a paid model there are no limits. The page says so and shows no zeros. Calls from an earlier time still show.
- The table has one row for each day, purpose, provider and model, the newest day first, and a total. A day without a call has no row. The table scrolls by keyboard on a narrow screen. There is no chart, because `DESIGN.md` has no colours for one.
- No call in the chosen days, and no call ever, are two different sentences.
- A cost under $0.0001 that is not zero says so. A cost under one dollar has up to four decimals, and always four in the table, so that the digits line up. Others have two.
- A failure, also a 503, is a failure with a retry and never an empty report.

Tests: `src/features/operations-admin/operations-page.test.tsx`, `src/features/operations-admin/schedules-page.test.tsx`, `src/features/operations-admin/audit-page.test.tsx`, `src/features/operations-admin/model-usage-page.test.tsx`, `src/features/operations-admin/model-usage-failures.test.tsx`, `src/app/ops-route.test.tsx`, `e2e/operational-views.spec.ts`.
