# Deletion, new analysis and return of an item

What a user can do with a whole item of the library. The server side is `docs/specs/library-deletion.md` of `ratatoskr-platform`. The routes have no capability name of their own, so the controls are there with the [reader](archive-search-reader.md).

## Deletion

- "Delete from the library…" stands at the end of the reader. The question names the title, what goes, what stays for this kind of source, that answers which used the item are withdrawn, that there is no undo, and that encrypted backups can keep the text for about 90 days. The button that keeps the item has the focus.
- "Delete the item" sends `DELETE /v1/library/items/{analysis_id}` with an `Idempotency-Key`. Then the page of the operation opens. It says that the item is deleted only when the operation has succeeded. The stage `erasing_files` means that the item has left the library and that its files still go, which can take hours.
- An operation of a capture that ended with a document or a post and without an analysis has "Delete what is saved…". The newest result with `document:` or `social_source:` decides what the question says. The request is `DELETE /v1/library/captures/{operation_id}`. A capture that runs or that saved nothing has no such button.
- A capture with `item_removed` says that its item was deleted, and opens no analysis. The recent captures say so too.
- An entry of a feed with `item_removed` says that it was deleted and offers to save it again. An entry that is `skipped` waited too long, or the user deleted its page.

## New analysis

- "Analyse again…" says that this is another paid call and that the analysis stays until the new one is ready. It sends `POST /v1/library/items/{analysis_id}/reanalysis` with an `Idempotency-Key`.
- The page of the operation opens the new analysis when it is there. After a failure it shows the reason of the server, and "Back to the item" leads to the old analysis. The address holds the item as `item`.
- An older analysis links to the one that the library shows now.

## Return of a source

- The page of a repository, a post, a note, a conversation or a project looks up its analysis. The code `platform.library.source_removed` says that the user deleted it. The page says so and offers "Bring back…".
- The question says that it is a paid call and that tags and highlights do not come back. The request is `POST /v1/library/sources/{family}/{source_id}/return`.

| `state`         | What the page says                                                       |
| --------------- | ------------------------------------------------------------------------ |
| `requested`     | It is being analysed and appears after that                              |
| `not_available` | The service does not hand it over now, and what the user can do about it |
| `source_gone`   | The service does not have it any more                                    |
| `waiting`       | The service does not answer now, and the server asks it again for a day  |
| `when_changed`  | It appears when its content changes                                      |
| another one     | It came back                                                             |

## Failures

- A request without a clear answer leaves the question open and says that the outcome is not known. "Try again" sends the same key, so nothing happens twice. A closed question that is opened again gets a new key.
- A `503` for a deletion or a new analysis says that nothing was started. A `404` says that the library does not have the item any more.

Tests: `src/features/library-item/item-actions.test.tsx`, `src/features/source-analysis/source-return.test.tsx`, `src/features/feeds/entries.test.tsx`, `src/features/notes/file-panel.test.tsx`, `src/features/capture/capture-library.test.tsx`, `e2e/library.spec.ts`.
