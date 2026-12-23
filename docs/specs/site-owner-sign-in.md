# Site owner sign-in

The consent page `/sites/{site}/sign-in`, where the owner allows a sign-in on a site, and the site sessions in the list on `/sessions`. The behaviour that several repositories share is in `docs/specs/site-owner-session.md` of `ratatoskr-workspace`.

## Consent page

- The address carries a `challenge` of 43 base64url characters and a `return` path. The path starts with one `/` and has at most 1024 bytes. If either is wrong, the page says so and offers no sign-in.
- Before the confirmation, the page shows the site id, the hostname and the capabilities of the active manifest.
- The confirmation sends `POST /v1/sites/{site}/sign-in-codes` with the challenge and the return path. Then the browser goes to the `redirect_url` of the answer.
- The browser goes there only when the URL is `/.ratatoskr/sign-in/` on the approved hostname, over HTTPS, without a user name, a password or a port. Otherwise it stays, and the page says so.

## When there is no sign-in

- A site that is not approved gets no confirmation and no code request. The page links to `/sites/{site}` for the approval, also when the manifest cannot be read.
- When the active manifest is not the approved one, the page offers no sign-in either and links to the approval.

## Session list

- Each live `site_owner` session is in the group of its site, with the hostname, the time of issue and the last use. Other sessions are in a separate list.
- The owner can end all sessions of a site with `POST /v1/sessions/revoke-site` and the body `{"site_id":"<site>"}`, or one session with `DELETE /v1/sessions/{session_id}`. Both ask first.
- While a revocation runs, the buttons of that group are disabled.
- Afterwards the ended sessions leave the loaded pages, and the other loaded pages stay. After all sessions of a site end, the message names the number.
- A session that the server no longer knows also leaves the list.

Tests: `src/features/sites/SiteSignInConsent.test.tsx`, `src/features/sites/site-sign-in.test.ts`, `src/features/sessions/SessionList.test.tsx`.
