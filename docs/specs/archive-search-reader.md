# Archive search and reader

The search page `/` and the document reader `/documents/{id}`. Both work on fixture data today.

## Fixture data

- The pages read a fixed local fixture through an injectable source. They send no request to a search or document route and define no wire types of their own.
- Planned: the live data of Knowledge, when the client uses the generated search and document operations. Until then this integration is pending.

## Search

- The page has a query field, a mode control, an optional tag filter and result pages. It offers only the modes and the tags that the data declares.
- The query, the mode, the tag and the page are in the URL, so a reload or a shared link gives the same view.
- A mode, a tag or a page that does not exist resolves to an available mode, no tag or a valid page.
- A new query, mode or tag goes back to page 1.
- Each result shows its title, why it matched, a snippet and its tags.
- The snippet highlights every literal occurrence of the query, without regard to case. Characters of a regular expression are plain text, and an empty query highlights nothing. Content is always rendered as text, never as markup.

## Reader

- Above the text, the reader shows the source address, the extraction path, every extraction warning, and the TLDR and key points. The tags of the document follow the text.
- Without an analysis, the reader says that none is available and shows no summary and no key points.

## Settings and progress

- Font size, line height, line width, theme and font family are kept in local storage and come back at the next visit. If a stored value is not valid, the reader uses the default settings.
- The reader shows the progress and stores it for each document as a ratio of the scrollable distance. Resume scrolls to the same ratio: one half of 800 pixels gives 400 pixels. A stored value that is not valid is ignored.
- Read and favourite are buttons that change only this view. They are not stored, and the page never says that Platform changed the archive.

Tests: `src/features/search/search-page.test.tsx`, `src/features/search/search-state.test.ts`, `src/features/search/snippet.test.tsx`, `src/features/reader/reader-page.test.tsx`, `src/features/reader/reader-preferences.test.ts`, `src/features/reader/reader-progress.test.ts`.
