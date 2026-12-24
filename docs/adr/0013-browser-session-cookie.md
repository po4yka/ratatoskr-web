# ADR-0013: The browser session is a cookie that a one-time code opens

> Status: Accepted  
> Date: 2026-12-24  
> Supersedes: [ADR-0006](0006-credential-custody.md)

## Context

The user had to get a bearer credential from another client and paste it here. It lay in `sessionStorage`, where every script of the page can read it. Nothing renewed it, and a sign-out only forgot it: the session stayed live at the server.

Platform now has a browser session (its [ADR-0018](https://github.com/po4yka/ratatoskr-platform/blob/main/docs/adr/0018-browser-session.md) and `docs/specs/browser-sessions.md`). The Telegram bot shows a one-time code, and the browser exchanges it for a cookie with `HttpOnly`, `Secure` and `SameSite=Strict`. ADR-0006 names this contract as the reason to decide again.

## Decision

1. **The cookie replaces the pasted credential completely.** The client has no code that takes, holds or sends a bearer credential. No script can read the new one.
2. **One origin, and no base URL.** The browser binds the cookie to the origin that set it. nginx joins the client and Edge in a deployment, and the Vite proxy joins them in development and in the browser tests. `VITE_API_BASE_URL` is gone.
3. **The gateway marks every unsafe request** with `X-Ratatoskr-Web-Request: 1`. It is in one place, so a feature cannot forget it. The browser adds `Origin` itself.
4. **All tabs share a note about the session, not the session.** `localStorage` holds the session id, the user id and the time of the last refresh. A tab learns from it that another tab refreshed, signed out or signed in. It is never a proof of a session: only an answer of the server is.
5. **Sign-in, refresh and sign-out run one at a time over all tabs**, under one Web Lock. Each of them sets the same cookie, and the answer that arrives last wins. A refresh beside a sign-out could otherwise bring the session back after the user saw that it ended. A call ends after 15 seconds, so a hanging one does not block the other tabs.
6. **An open tab refreshes the session once a day.** A session ends seven days after its last refresh, so six more daily attempts can fail before that. Platform ends it 30 days after the sign-in at the latest.
7. **A 401 is not the end at once.** Two tabs share one cookie, and a refresh in one of them makes the requests of the other fail. The gateway refreshes once, repeats the request once also when the refresh was refused, and opens the sign-in page only when that request is refused too.
8. **Only the server can sign out.** No script can delete the cookie. Without a confirmed answer the client says that the user may still be signed in, and offers to try again.

## Rejected

- **A `BroadcastChannel` beside the note.** It would be a second source for the same fact, and a tab that slept through a message could not ask for it later.
- **A refresh shortly before the seven days end.** A computer that sleeps over a weekend would miss it.
- **A local sign-out when the server cannot be reached.** The page could look signed out while the cookie still opens the archive at the next reload.
- **Taking the 404 of the sign-in route as a capability.** It is read only as the answer to a sign-in, as Platform ADR-0018 defines it. `GET /v1/capabilities` stays the one source of capabilities.

## Consequences

- A person who already has a session signs in once more. There is no path for the old credential.
- A sign-in, a sign-out and the end of a session show in every tab of the browser.
- When the answer of a refresh is lost on the way, the browser keeps a cookie that no longer works, and the user signs in again. The refresh request outlives its page (`keepalive`), so closing a tab is not such a case.
- In a browser that denies storage, each tab refreshes on its own and learns about a sign-out from its next request.
- Chromium keeps a `Secure` cookie from `http://127.0.0.1`, which the browser tests need. A browser that does not, needs `https` in front of the development server.

## Security and privacy impact

A script that runs in the page can still act as the user while the page is open, but it cannot take the credential away. The session id in `localStorage` is an identifier and authenticates nothing. The sign-in code is never stored or logged.

## Accessibility impact

The code field has a visible label, the purpose `one-time-code` and no length limit, so a password manager, a screen reader and a paste with spaces work. A failure is announced, belongs to the field's description and returns the focus to the field.

## Validation

`src/api/gateway/client.refresh.test.ts`, the tests in `src/auth/`, `src/features/login/login-page.test.tsx`, `src/features/signout/sign-out.test.tsx` and `e2e/sign-in.spec.ts`, which uses the real cookie, the real lock and two tabs.
