# Session and sign-in

How the client decides who is using it, keeps the credential, signs in and signs out.

## Start

The client asks Platform before it shows any page. A loading state shows until the answer is there. There is no blank screen and no flash of protected content.

| Situation | Result |
|---|---|
| Platform accepts the stored credential | The shell opens with the requested page |
| Platform refuses it | The credential is discarded and the sign-in page opens |
| No credential is stored | The sign-in page opens, without a request |
| Platform cannot be reached | A page says so and offers a retry. The user does not look signed out |

## The credential

- The credential is in `sessionStorage`, as ADR-0006 decides. It survives a reload of the tab.
- The gateway reads it for each request. No other module keeps it.
- Sign-out or a confirmed revocation removes it completely.
- The client does not refresh a credential. When Platform refuses it during use, the client discards it and the request fails with `revoked`. The open page shows the failure, and the sign-in page opens at the next reload.

## Signing in

- The user pastes an existing Platform credential. The client checks it with `GET /v1/capabilities` and stores it only when Platform accepts it.
- A refused credential gives a message and is not stored.
- An unreachable Platform gives a different message, and the user can try again.
- The client invents no request or answer for an endpoint that the pinned contract does not have.

## Signing out

- Sign-out is in the account menu and asks first. It runs once, removes the credential and opens the sign-in page. A request that was running is not sent again with the ended session.
- The session ends only on this device. The client does not call the server to revoke it, and the text claims no more than that.

## The shell

- Every page except `/login` and `/status` is inside the shell: navigation, a theme switcher (light, dark, system) and the account menu.
- Without a session, a protected URL leads to the sign-in page. After the sign-in, the user arrives at the URL they asked for.
- A theme choice works at once, survives a reload, and the switcher shows which one is active.
- The shell works with the keyboard alone, including sign-out. It has visible focus and a skip link.
- Each page loads its own code. On a cold start a loading state fills the page area. From another page, the earlier view stays until the new one is ready.

Tests: `src/auth/auth-context.test.tsx`, `src/auth/boot.test.ts`, `src/auth/custody.test.ts`, `src/auth/provider.test.ts`, `src/auth/session-gateway.test.ts`, `src/components/shell/shell.test.tsx`, `src/components/shell/lazy-route.test.tsx`, `src/features/login/login-page.test.tsx`, `src/features/signout/sign-out.test.tsx`.
