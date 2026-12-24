# Notes write-back

How the owner changes a connected vault: the editor of a note, the write-back switch, and the page that resolves a conflict (`/notes/conflicts/{id}`). The behaviour that several repositories share is in `docs/specs/notes-write-command.md` of `ratatoskr-workspace`.

## Saving a note

- A save first uploads the content on the blob route of the connection: open, send, finalize. Then it sends one `update` with the path, the `BlobRef` of the upload, and as `base_hash` the SHA-256 of the bytes that the editor loaded.
- The saved content becomes the base of the next save only when its write operation succeeds. After a failed write, the next save names the old base.
- Save is disabled from the click until the write operation ends, so two saves never run at once.
- An empty note cannot be saved.
- What happens to unsaved text when the session ends is in [session-auth.md](session-auth.md).
- The end of an operation is reported to the view once, also when the view renders again.

## Idempotency keys

- Each write, resolution and write-mode change sends an `Idempotency-Key`.
- The key stays the same while no answer has accepted the request and the content, the choice or the mode is the same. Another content, choice or mode gets a new key.

## The write-back switch

- The page of a connection has two buttons, on and off. A change sends `PUT /v1/notes/connections/{id}/write-mode` with `{"write_mode":"on"}` or `{"write_mode":"off"}`.
- The page does not show the current mode, because `ratatoskr-notes` does not report it yet. It shows the result of the last change.

## Progress of a write

| Code or stage | What the page says |
|---|---|
| Stage `awaiting_device` | The change waits for the device of the vault |
| Stage `awaiting_obsidian` | The change waits for the server copy and Obsidian Sync |
| `notes.write.unsafe_path`, `notes.write.unsupported`, `notes.sync.reconfigure_failed` | Each has its own sentence |
| `notes.write.partially_applied` | The vault applied only a part of the rename and its link updates |
| Warning `notes.write.transformed` | The vault saved the file with other bytes |

A write that raised a conflict links to it, by the `conflict_id` of its error or by its result.

## Resolving a conflict

- The page shows the vault version, the version of the owner, the common base and, if there is one, the merge proposal. A side over the limit is named as too large to show.
- The choices are `keep_current`, `keep_writer`, `accept_merge` and `custom`. `accept_merge` is offered only with a merge proposal, and `custom` only for a text file.
- The page reads the operation of the conflict to say why it exists. It gives no reason before that answer. For `notes.write.partially_applied` it says that only a part was applied. Otherwise it says that the file changed in the vault meanwhile.
- When the conflict has `stale_paths`, the page lists each path with a link to its file.

Tests: `src/features/notes/editor.test.tsx`, `src/features/notes/write-retry.test.tsx`, `src/features/notes/write-progress.test.tsx`, `src/features/notes/conflict-view.test.tsx`.
