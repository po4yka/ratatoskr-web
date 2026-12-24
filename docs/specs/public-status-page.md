# Public status page

`/status` shows the health of the deployment to any visitor, without a sign-in and without private details.

## Requests

- The page requests only `GET /v1/status`, without the session cookie. It starts no session check and no capability read, and it never redirects to the login page.

## What it shows

- It names the overall state and the state of each component in words: operational, degraded, unavailable or unknown. Colour is never the only sign. An unavailable component never looks healthy or absent.
- An old observation is marked as stale. A component without an observation says so.
- Loading, a failed request and a document without components look different.
- When a refresh fails after an earlier success, the page reports the failure, keeps the earlier facts and marks them as stale. Planned: a refresh after a success. Today the page offers a new read only after a failure.

## Access

- The page has one main landmark, one main heading, its own title and description, and visible focus.
- Retry works with Enter and Space and sends a new request. Planned: focus stays visible after it. Today the button leaves the page, and the focus goes with it.

Tests: `src/features/status/status-page.test.tsx`, `e2e/public-status.spec.ts`.
