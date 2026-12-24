# Collections and tags

The pages `/collections`, `/collections/{collection_id}` and `/tags`, where a user groups and labels documents. The server side is "Tags and collections" in `docs/specs/library-api.md` of `ratatoskr-platform`.

The routes have no capability name of their own. The pages need `library.search`, because the same service answers them.

## Lists

- The pages show 25 entries at a time, and the page is in the address as `page`. The server gives no total, so "Next" works as long as `has_more` says that there is more.
- Tags come by name, collections with the last changed first. Each entry has its number of documents.
- After each change the page reads its list again. A read that fails leaves the old list, says that it can be out of date and offers to try again. An empty list and a failed one have different texts.

## Names

- A tag has 1 to 128 characters and a collection 1 to 256, without the space at the ends. The client refuses another name before it sends anything.
- A creation sends no idempotency key. The server answers `platform.library.name_taken` when the name is in use without regard to case, also after a repeat whose first answer was lost. The client then looks for the object with this name in the list and says that the user already has it.
- A new name that is in use is refused with this reason. Nothing is merged.
- After a failure without a clear answer, the page says that the outcome is not known. The name stays in the field.

## One collection

- The documents are in the order of the user. "Up" and "Down" move a document by one place, also over the end of a page. The new order is the one that the server gives, and the focus stays on the control.
- "Take out" removes the document from the collection only. It needs no question, because the document stays in the archive.
- An item without an analysis has no link and no control, and the page says why.
- An unknown id, the id of another user and an address that is no id show "No such collection".
- The page shows the name of the collection and the number of all its documents, both from the answer about the collection.
- Documents come into a collection from the reader. See [archive-search-reader.md](archive-search-reader.md).

## Deletion

- The deletion of a tag or a collection asks first. The dialog names the object and says what goes and that the documents stay.
- If the server does not know the object any more, it counts as deleted.

## The tag filter in search

- The name of a tag leads to the search with this tag. See [archive-search-reader.md](archive-search-reader.md).

Tests: `src/features/organize/organize-source.test.ts`, `src/features/tags/tags-page.test.tsx`, `src/features/collections/collections-page.test.tsx`, `src/features/collections/collection-page.test.tsx`, `e2e/organize.spec.ts`.
