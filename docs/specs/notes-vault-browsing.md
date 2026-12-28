# Notes vault browsing

How the owner connects an Obsidian vault on `/notes`, follows the connect operation, reads the files on `/notes/{connection}` and disconnects the vault. The page needs the capability `notes.vaults`. The behaviour that several repositories share is in `docs/specs/notes-vault-connections.md` and `docs/specs/notes-file-index.md` of `ratatoskr-workspace`.

## Connecting

- The form says that the server can read every file of the vault, also with end-to-end encryption. The field for the end-to-end password appears only after the owner accepts this. Without the acceptance no request is sent.
- The Obsidian password, the MFA code and the end-to-end password go only into the body of `POST /v1/notes/connections`, once. They never enter a URL, browser storage or a log, and their fields are cleared when the request ends.
- The request has no `Idempotency-Key`, because Edge keeps no digest of a body that holds passwords.
- Edge answers `202` with `{ operation_id, status, connection }`. The view follows `/v1/operations/{operation_id}`.

## Progress and failures

- The view shows the status and the phase of the `notes.connection.connect` operation:

| Stage | Shown as |
|---|---|
| `login` | Step 1 of 4 |
| `setup` | Step 2 of 4 |
| `first_sync` | Step 3 of 4 |
| `indexing` | Step 4 of 4 |

- Each stable error code has its own message, whether it comes from `ratatoskr-notes`, from Edge, or from Platform as `platform.operation.stale`. `notes.sync.e2e_password_wrong`, for example, says that the end-to-end password is wrong.
- A connect that ends as `partially_succeeded` shows its warning, for example `notes.sync.journal_unreadable`.

## Browsing

- The list shows each connection with its channel and its state. A connection opens the list of its files.
- A file shows its text, links, tags, properties and backlinks. There is no editable field until the owner opens the editor. See [notes-write-back.md](notes-write-back.md).
- The bytes come from `GET /v1/notes/connections/{id}/files/{*path}` and the rest from `GET /v1/notes/connections/{id}/index/{*path}`. The path is sent as path segments.
- A file links to its analysis in the library, or offers to bring it back, as in [library-items.md](library-items.md#return-of-a-source).
- A link to a file of the vault opens it. A link without a target is marked as not in the vault.
- A file that is not UTF-8 text is named as not text. `notes.file.not_found` says that the file is not in the vault now.

## The path in the address

- The view requests a file and its index only when the path is in the loaded file list. For any other `?file=` it says that the file is not in the vault and sends nothing.
- The calls themselves refuse a path with an empty, `.` or `..` segment, also with percent-encoded dots. They fail with `notes.file.not_found` before any request, so a crafted address cannot reach another Edge route.

## Disconnecting

- A disconnect asks first, in a dialog that names the vault. No request is sent before the owner confirms.
- `notes.connection.cleanup_failed` is shown as a disconnect that did not happen: the vault is still connected, and the owner can try again later.

Tests: `src/features/notes/connect.test.tsx`, `src/features/notes/connect-operation.test.tsx`, `src/features/notes/browse.test.tsx`, `src/features/notes/file-panel.test.tsx`, `src/features/notes/file-path.test.tsx`.
