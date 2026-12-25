# Posts of Threads, Instagram and X

The pages under `/social/threads`, `/social/instagram` and `/social/x`: the saved posts, and for Threads and Instagram the data exports and the import of an export.

## Availability

- The pages of a provider need the section `threads`, `instagram` or `x` in `services` of the capability document ([capability-gating.md](capability-gating.md)).
- When the service does not answer (`502` or `503`), the page says that its archive does not answer now. After a `504` it says that the server did not answer in time. Both offer to try again, and the rest of the client works.
- Every text comes from other people and is shown as text. The link to a post is a link only when it is an HTTP or HTTPS address. Another address is shown and leads nowhere.
- The method, the authority, the availability, the type of a medium and the state of an export can get new values. A value that the client does not know is shown as it is.

## The list

- A post has no title, so its entry has the author and the time when it was collected: when the user saved it, or for a post of an Instagram export the time that the export gives. A post without an author says so.
- The title of a bookmark of X says what its time is: "published" with the time of the post, or "found" with the start of the scan when X did not say when the post was published.
- An entry shows the start of the text, how the post was saved, and the last known availability at the provider. "Load more" follows the cursor.
- A post can have no text, for example one that was saved by its link. The page then says "Saved without its text.", and the page of the post adds how to get it: open the post and click the browser extension.
- No page says that a post is in the Saved list of the provider now, because no route knows it.
- An entry of X says "Your bookmark at X" for a bookmark, and how it was saved for a capture. A post that is both is two entries, because the service keeps two records.
- A bookmark that a scan saw as removed stays in the list and says that it is no longer in the bookmarks at X.

## One post

- The page shows the whole text, the link to the provider, the author, when and how the post was saved, why it is in the archive, and what the last check at the provider found and when. Without a check it says that the post was never checked.
- The author is not confirmed by the provider, and the page says that. The author of a bookmark comes from X, so its page does not say it.
- A post of Instagram lists its media: the type, and whether the archive has the file. Threads sends no media today, so its page has no such section. A post of Threads lists the posts that it refers to.
- A post of X shows when it was published, or that this is not known.
- X does not say when the user saved a bookmark, and the page says that. It shows when a scan saw the bookmark first and last, and when it was seen as removed. The time of collection is named "Start of the scan". No text calls one of these times the time of saving.
- The post looks up its analysis in the library by `source_id`, with the family `social`, and links to the [reader](archive-search-reader.md). The rules are those of a [repository](github-catalog.md#one-repository).

## Data exports

Only Threads and Instagram have this section and the import. The page of X does not ask for exports.

- The section shows only when there is an export or its read failed.
- An export shows its state, when it arrived, its size, a failure, what the import found, and the comparison with the saved posts. The disclaimer of the service is always beside the counts of the comparison, and the warnings are below it.

## The import of a data export

- The form shows only when the deployment has `social_exports.instagram` or `social_exports.threads`, the one of the page. It tells the user to export only the saved posts, in the format JSON.
- The file must have 1 to 536870912 bytes and start with the mark of a ZIP file. Otherwise the form says why, and no request is sent. The server checks this again and decides. The name of the file is never sent.
- The requests go to `/v1/social-exports/{provider}`: the preparation, the open, the status, the chunks of 8 MiB that are missing, and the end. The operation of the import opens then, also when the answer to the end is `platform.social_export.finalize_running`.
- First the browser reads the file for its SHA-256, and the form shows how much is read. A worker does this in pieces of 4 MiB, so the page stays usable and the file never is in memory as a whole. Nothing is sent before the digest is there. "Stop sending" ends the worker. The chunks are read one by one after it.
- When the browser cannot read the file any more, during the digest or later, no import starts, and the form asks for the file again. A change that the browser does not notice gives another digest at the server, which refuses the file.
- When the worker does not run, the form asks to load the page again. A page that was open during a deployment can miss its script.
- The `Idempotency-Key` is `{provider}:{sha256}`. When the page was closed, the user chooses the same file again, and only the missing chunks are sent.
- `platform.social_export.ended` and `platform.social_export.cancelled` are never repeated with the same key. The form links to the old import and offers "Import it again", which uses `{provider}:{sha256}:2`, then `:3`, and so on.
- After a `5xx` or a lost answer to a chunk, the client reads the status, which also renews a session that has ended, and sends what is missing. After three failures without a new chunk between them it stops and says that what arrived stays.
- A `429` stores nothing. The client waits for the seconds of `Retry-After`, or 60 without it, and sends the same request again. That is not one of the three failures. The form says so for a wait of 5 seconds or more, and "Stop sending" works during every wait, also before the end. When the waits for one request would be longer than 5 minutes together, the upload stops and says when to try again.
- A `413` for the preparation repeats what to export. A `404` or a `503` for it says that the archive takes no exports now. A `413` for a chunk says that the operator has to raise the limit for a request.
- Without a clear answer to the end, the form says that it is not known whether the import started. When the service refused the export, it says so and links to the operation.
- "Stop sending" is there until the last chunk is sent. It sends no end, so no import starts. Leaving the page does the same.

Tests: `src/features/social/social-page.test.tsx`, `src/features/social/x-posts.test.tsx`, `src/features/social/export-upload.test.tsx`, `src/features/social/export-resume.test.tsx`, `src/features/social/export-digest.test.tsx`, `src/features/social/export-limit.test.tsx`, `src/features/archive-upload/patient-request.test.ts`, `src/lib/file-digest.test.ts`, `e2e/social.spec.ts`, `e2e/social-export.spec.ts`.
