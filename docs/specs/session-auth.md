# Session and sign-in

How the client decides who is using it, signs in and out, and keeps the session. The decision is in [ADR-0013](../adr/0013-browser-session-cookie.md). The server side is `docs/specs/browser-sessions.md` of `ratatoskr-platform`.

## Start

The client asks Platform with `GET /v1/capabilities` before it shows any page. A loading state shows until the answer is there. There is no blank screen and no flash of protected content.

| Situation | Result |
|---|---|
| Platform accepts the cookie | The shell opens with the requested page |
| Platform refuses it, or there is no cookie | The sign-in page opens |
| Platform cannot be reached, or gives no usable answer | A page says so and offers a retry. The user does not look signed out |

## The session

- The credential is only in the cookie `__Host-ratatoskr-session`, which no script can read. The client holds no credential and sends no `Authorization` header.
- The key `ratatoskr.session` in `localStorage` holds the session id, the user id and the time of the last refresh, or the word `ended` after the server refused the session. All tabs share it. It is a note and no proof of a session.
- The client and the API have one origin. In development the Vite server forwards `/v1` to `RATATOSKR_PLATFORM_URL`, by default `http://127.0.0.1:8080`.
- Sign-in, refresh and sign-out run one at a time over all tabs of a browser. Each gives up after 15 seconds.

## Signing in

- The user sends `/login` to the Telegram bot and enters the one-time code. The client exchanges it with `POST /v1/sessions/browser`.
- Case, spaces and dashes in the code do not matter, and the server reads `O` as `0`, and `I` and `L` as `1`. The client sends the text as it was typed. It sends nothing when the text does not have 12 characters without spaces and dashes, because all users share the attempts of a server.
- The field has the purpose `one-time-code` and no length limit. It has the focus when the page opens and again after a failure. The failure is announced and is part of the description of the field.
- After an accepted code the client asks the server once whether the session stands, because it cannot see the cookie.
- Each failure has its own message:

| Answer | Message |
|---|---|
| `401` | The code was not accepted. Send `/login` again |
| `404` with `platform.route.not_found` | Web sign-in is not set up in this deployment |
| `403` | The server does not accept a sign-in from this address |
| `429` | Try again after the time in `Retry-After`, or in a minute without that header |
| Accepted, but the session does not stand | The browser did not keep the cookie |
| No answer | It is not known whether the code was used |
| Anything else | The server could not finish the sign-in |

- After the sign-in the user arrives at the URL they asked for.

## Signing in with a passkey

- Below the code there is a button for a passkey, in a browser that has `PublicKeyCredential.parseRequestOptionsFromJSON`. The code is always there too: it is the first sign-in and the recovery. How a passkey is added is in [passkeys.md](passkeys.md).
- The client asks for a challenge with `POST /v1/sessions/passkey/challenges`, gives it to the browser as it is, and sends the answer of the authenticator with `POST /v1/sessions/passkey`. The session is the same as after a code, and so is the check that the cookie was kept.
- While the person decides, nothing holds up the other tabs. When the page goes away meanwhile, the question is withdrawn and no session opens.
- Without a session the client cannot read the capabilities. When the first request answers `404` with `platform.route.not_found`, the page says that passkeys are not set up, removes the button and puts the focus on the code.
- The browser does not say whether the person refused, waited too long or has no passkey. The message is the same for the three, and it names the code. The other failures are those of the table above, in words for a passkey.

## Keeping the session

- An open tab refreshes the session with `POST /v1/sessions/browser/refresh` when the last refresh is a day old or its time is not known. It looks at the start, every hour, and when the user comes back to the tab. Of all tabs only one refreshes.
- A failed refresh of this kind shows nothing. The next one follows within an hour.
- What a `401` during use does is in [api-gateway.md](api-gateway.md). When the session is over, the sign-in page opens, says that the session ended, and leads back to the same page.

## Signing out

- Sign-out is in the account menu and asks first. It ends the session at the server with `DELETE /v1/sessions/browser`.
- Only a confirmed answer opens the sign-in page. When the server cannot be reached or refuses, the dialog stays open, says that the user may still be signed in, and offers to try again.
- The dialog cannot be closed while the request runs.

## Other tabs

- A sign-out in one tab opens the sign-in page in the others.
- A sign-in in one tab makes the others ask the server again, and nothing that they showed stays, because the user can be a different one.
- A tab that comes back from the back/forward cache compares the shared note and does the same.
- In a browser that denies storage, a tab learns this from its next request.

## Unsaved text

- When a session ends without a sign-out, the client keeps what the open editors hold: the text of a note, the resolution of a conflict and the settings of a publication. The same holds when another tab opens a different session.
- After a sign-in of the same user, the same editor opens with that text and says that it is not saved. The client sends nothing by itself. A note keeps the revision that it started from, so a save cannot silently overwrite a newer one.
- A sign-in of another user deletes the text. So does a sign-out that the user asked for, in this tab or in another one.
- The text is only in the memory of the tab, never in the storage of the browser and never at the server. It stays there until an editor takes it back, and at the longest until the tab is closed or reloaded.
- When the client does not know whose session ended, for example because the browser denies storage, it keeps nothing.
- Closing an editor or leaving its page during a session discards the text, as before.

## The shell

- Every page except `/login` and `/status` is inside the shell: navigation, a theme switcher (light, dark, system) and the account menu.
- Without a session, a protected URL leads to the sign-in page.
- A theme choice works at once, survives a reload, and the switcher shows which one is active.
- The shell works with the keyboard alone, including sign-out. It has visible focus and a skip link.
- Each page loads its own code. On a cold start a loading state fills the page area. From another page, the earlier view stays until the new one is ready.

Tests: `src/auth/auth-context.test.tsx`, `src/auth/provider.test.ts`, `src/auth/provider.refresh.test.ts`, `src/auth/session-gateway.test.ts`, `src/auth/session-lock.test.ts`, `src/auth/session-record.test.ts`, `src/auth/unsaved.test.ts`, `src/auth/unsaved-text.test.tsx`, `src/auth/passkey-sign-in.test.ts`, `src/components/shell/shell.test.tsx`, `src/components/shell/lazy-route.test.tsx`, `src/features/login/login-page.test.tsx`, `src/features/login/passkey-sign-in.test.tsx`, `src/features/signout/sign-out.test.tsx`, `e2e/sign-in.spec.ts`, `e2e/passkeys.spec.ts`.
