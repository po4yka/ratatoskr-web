# Paired devices

The page `/devices`, where a user connects the browser extension or the mobile app with a pairing code, sees the paired devices and revokes one. The server side is `docs/specs/device-credentials.md` of `ratatoskr-platform`. The page is in the account menu, and every signed-in user can use it.

## Creating a code

- There is one button for the browser extension and one for the mobile app. Each sends `POST /v1/devices/pairing-codes` with the device kind, so the code works only for that client.
- The page says before the creation that whoever enters the code gets access to the archive, until the device is revoked.
- The code is shown with its client and the time until which it works. It is only in the state of the open page. It is not in storage, not in the address, and it is gone after a reload.
- The focus moves to the heading of the code. A button copies the code. When the browser does not allow that, the page says to select it.
- When the time has passed on the clock of the browser, the page says so. The code stays readable, because that clock can be wrong.
- A new code replaces the one before it, at the server and on the page. While a request runs, no second one starts.

## The list

- It comes from `GET /v1/devices`, newest first, one page at a time. Each device has its name, its kind, when it was paired and when it was last used. A device without a name is called by its kind. A kind that the client does not know is shown as the server sent it.
- The list does not update by itself. A button reads it again, for example after a device has paired.
- A failure is never shown as an empty list. When a later page or a refresh fails, the devices that are loaded stay, with the failure below them.

## Revoking

- The question names the device, when it was paired and the consequence: the device is signed out at once and needs a new code. The safe answer has the focus.
- `DELETE /v1/devices/{device_id}` revokes the device and its sessions. The question stays open and cannot be closed until the server has answered.
- Only a confirmed answer removes the device from the page. After another failure the question says that the device may still have access, and offers to try again. When no clear answer came, it says that the outcome is not known.
- `404` means that the server does not know the device any more. The page says so and removes it.
- After the removal the focus moves to the sentence with the outcome. A list that was asked for before the revocation does not bring the device back.

## Failures

| Answer        | Message                                                                                                                                 |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `429`         | Try again after the time in `Retry-After`, or in a minute without that header                                                           |
| `504`         | The server did not answer in time. After a request for a code or a revocation it is not known whether it was done, and the page says so |
| No connection | You are offline. For a code or a revocation the same as after `504`                                                                     |
| `401`         | The sign-in page opens, as [session-auth.md](session-auth.md) describes                                                                 |

Tests: `src/features/devices/pairing.test.tsx`, `src/features/devices/device-list.test.tsx`, `src/features/devices/device-revocation.test.tsx`, `e2e/devices.spec.ts`.
