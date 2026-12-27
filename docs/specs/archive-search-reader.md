# Archive search and reader

The search page `/` and the reader `/documents/{analysis_id}`. Both show the library of the signed-in user. The server side is `docs/specs/library-api.md` of `ratatoskr-platform`.

Both need the capability `library.search`, because the routes of one analysis have no name of their own. The read state needs `library.read_state`. Platform withdraws both names while Knowledge does not answer.

## Search

- The page reads `GET /v1/library/search`, 25 results at a time. Without a text it shows the archive, the most recently updated first.
- The text, the read state, the tag and the page are in the address as `q`, `read`, `tag` and `page`, so a reload, a shared link and "Back" give the same view. A value that is not valid is left out. A new text or filter starts at page 1.
- The text goes out when the user submits it, not for each letter. The client refuses more than 512 characters before it sends anything, and it sends one search at a time.
- Each result has its title, its read state and, for a text, an excerpt. The server marks each matched word in the excerpt with `<b>`. The client shows these marks as highlights and everything else as text, also other markup.
- The tag filter offers the first 100 tags by name. A tag of the address that is not among them stays chosen, and the filter says that it is not in the list. If the tags do not load, the search works without them.
- The server gives no total. "Next" works as long as `has_more` says that there is more.
- An empty archive, a search without a result and a page after the last one each have their own text. None of them stands for a failure.
- Each visit asks the server again.

## Reader

- The address names the analysis. The id of a search result is the same id, and the link of the bot uses it. A visitor without a session signs in and arrives at the same address.
- `GET /v1/library/items/{analysis_id}` gives the analysis. An unknown id, the id of another user and an address that is no id show "No such document".
- **Provenance:** the source address, the kind, when it was analyzed, and by which provider and model. Only an `http` or `https` address becomes a link, and it opens without a referrer.
- **Analysis:** the summary, and by `contract_version` the key points, the decisions, the topics and the evidence. The page also says when the analysis itself reports a limit: a post with little text, or a repository without a README. It names a form that it does not know and shows the text all the same.
- **Citations:** a control for each cited block moves the focus to it. While the block is not loaded, a text says so.
- **Tags:** each tag leads to the search for it, and can be taken off. A name in "Add a tag" creates the tag, or takes the one that has the name, and gives it to the analysis. A document with 100 tags gets no more.
- **Collections:** the reader puts the analysis at the end of the chosen collection. It offers the 100 collections that changed last. No route says which collections hold the analysis, so the page does not say it.
- **This item:** the deletion of the item and a new analysis, as in [library-items.md](library-items.md).
- The API gives no extraction warnings and no extraction path, so the page shows none.

## The text

- `GET /v1/library/items/{analysis_id}/document` gives the exact text of the analysis in parts. The page loads up to four parts at once, then a button loads four more.
- When a part fails, the loaded text stays, the page says that the rest is missing, and the button goes on from there.
- Entries with the same `block_id` become one block while `continues` is true, also over the end of a part.
- All text is escaped, Markdown and the language of a code block too. A kind that the client does not know shows its text, or says that it cannot be shown.
- Headings start at level 3, below those of the page. A list keeps its depths. Code and wide tables scroll inside their own region, which takes the focus.
- `in_context: false` means that the analysis did not get the block. The page says where such a stretch starts and ends.

## Read state

- The reader shows the state from the answer about the analysis and offers the other one. "Mark as read" and "Mark as unread" send `PUT /v1/library/items/{analysis_id}/read-state`. The page shows the state that the server stored.
- After a failure without a clear answer, the page says that the outcome is not known.

## Favorite

- The reader shows whether the document is a favorite. "Add to favorites" and "Remove from favorites" send `PUT /v1/library/items/{analysis_id}/favorite`. The route has no capability name, so the control is there with the reader.
- The page shows the flag that the server stored. A click while a change is on its way does nothing.
- After a failure the page keeps the last flag that the server named and says that the change was refused or that its outcome is not known. The next click asks for the same change again, which is safe to repeat.

## Settings and progress

- Font size, line height, line width, theme and font family are kept in local storage and come back at the next visit. If a stored value is not valid, the reader uses the default settings.
- For a document that is loaded whole, the reader shows the progress and stores it as a ratio of the scrollable distance. "Resume" goes to the ratio of the last visit: one half of 800 pixels gives 400 pixels. A stored value that is not valid is ignored.

Tests: `src/features/search/search-page.test.tsx`, `src/features/search/search-tag.test.tsx`, `src/features/reader/reader-page.test.tsx`, `src/features/reader/reader-organize.test.tsx`, `src/features/reader/favorite.test.tsx`, `src/features/reader/document-parts.test.tsx`, `src/features/reader/reader-blocks.test.tsx`, `src/features/reader/reader-preferences.test.ts`, `src/features/reader/reader-progress.test.ts`, `e2e/library.spec.ts`, `e2e/organize.spec.ts`.
