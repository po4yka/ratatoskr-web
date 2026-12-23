# Collections and tags

The pages `/collections` and `/tags`, where a user groups and labels archive records. Both work on fixture data today.

## Fixture data

- The pages use a fixed local source that a test can replace. They send no request to the Edge API and claim no capability gate.
- Each page says that the integration is pending and that changes are not saved to the archive.
- Planned: the live data, when the Platform contract has the operations and the capability names.

## Collections

- The list shows the collections, and a user can create, rename and open one. A new collection opens on its own address.
- A collection shows its items in the order of the source. A user can add an available record or remove an item, and the rest keep their order.
- Deletion asks first. The dialog names the collection and says that the list is removed and the records stay. Nothing is deleted before the user confirms.
- A change shows at once. If the source refuses it, the earlier list comes back with an error message, and the user can try again.

## Tags

- The page lists each tag with its number of records. A user can rename a tag.
- Before a merge, the page shows the source, the target, the affected records and the new count of the target. The merge runs only when the user selects the merge button under this preview.
- After the merge, the source tag is gone and the count of the target is right.

## The tag filter in search

- A selected tag is part of the search URL and limits the results to records with that tag. Clearing it removes the parameter and the limit. See [archive-search-reader.md](archive-search-reader.md).

Tests: `src/features/collections/collections-page.test.tsx`, `src/features/collections/curation-source.test.ts`, `src/features/tags/tags-page.test.tsx`, `src/features/search/search-page.test.tsx`.
