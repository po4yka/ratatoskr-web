# Passkeys

The page `/passkeys`, where a user adds a passkey, sees the passkeys and removes one. How a passkey signs in is in [session-auth.md](session-auth.md). The server side is `docs/specs/passkeys.md` of `ratatoskr-platform`.

The page and its entry in the account menu need the capability `sessions.passkeys`. Platform publishes it only when the operator has set a relying party id.

## Adding

- The user gives a name of 1 to 120 characters. The client checks that before it asks anybody.
- `POST /v1/passkeys/registrations` gives the options, the browser makes the passkey with them, and `POST /v1/passkeys` saves it with the name. The client passes the options and the answer on as they are.
- After the confirmation the passkey is in the list and the focus is on the sentence that says so.
- Leaving the page withdraws the question of the browser, and nothing is saved.
- A browser without `PublicKeyCredential.parseCreationOptionsFromJSON` and its sibling for requests shows the list and says that it cannot add a passkey.

| Failure                                          | Message                                                                                                      |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `platform.auth.recent_sign_in_required`          | The sign-in is older than ten minutes. The page offers the sign-out                                          |
| `platform.passkey.limit_reached`                 | There are ten passkeys. Remove one first                                                                     |
| Another `403`, or `SecurityError` of the browser | Passkeys do not work at this address                                                                         |
| `NotAllowedError`                                | No passkey was made. The browser does not say whether the user refused or waited too long                    |
| `InvalidStateError`                              | This device or passkey manager has a passkey already                                                         |
| `ConstraintError`, `NotSupportedError`           | This device cannot hold such a passkey                                                                       |
| `400` while it is saved                          | The server did not accept it. The passkey manager keeps a useless half, and the page says to remove it there |
| No clear answer while it is saved                | It is not known whether it was added. Refresh the list first                                                 |

## The list and the removal

- `GET /v1/passkeys` names all passkeys, at most ten, each with its name, when it was added and when it last signed in. A failure is never shown as an empty list. After each change the client reads the list again.
- The question before a removal names the passkey and says that open sessions stay, that the code from the bot still works, and that the passkey manager keeps its half. The safe answer has the focus.
- `DELETE /v1/passkeys/{passkey_id}` removes it. The question stays open until the server has answered. `404` with `platform.resource.not_found` means that it is gone. A `404` with another code does not.
- After any other failure the question says that the passkey may still sign the user in, and offers to try again. When no clear answer came, it says that the outcome is not known.

Tests: `src/features/passkeys/passkey-adding.test.tsx`, `src/features/passkeys/passkey-list.test.tsx`, `src/lib/request-failure.test.ts`, `e2e/passkeys.spec.ts`, which uses the virtual authenticator of Chromium.
