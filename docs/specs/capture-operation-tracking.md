# Capture and operation tracking

How a user submits a URL or a PDF file on `/capture` and follows the result on `/operations/{id}`.

## Submitting

- The form shows only when the deployment has `content.submit`.
- The value must be an HTTP or HTTPS URL with a host. Anything else gives an error in the form and sends no request.
- The request is `POST /v1/captures` with an `Idempotency-Key`. When the submission of a URL fails, the next try with the same URL sends the same key, so the server makes one operation.

## Submitting a PDF file

- The form shows only when the deployment has `content.submit_file`. The page itself needs `content.submit`.
- The field is required, so the browser asks for a file when none is chosen. The file must have 1 to 52428800 bytes and `%PDF-` in its first 1024 bytes. Otherwise the form says why, and no request is sent. The server checks this again and decides.
- `POST /v1/captures/files` opens a session with the size and the SHA-256 of the file and an `Idempotency-Key`. Then `GET .../status` tells which chunks the server has, `PUT .../chunks/{index}` sends the missing ones in pieces of 4 MiB, and `POST .../finalize` starts the capture. The page of the operation opens.
- The form shows how much is sent. After the last chunk it says that the server checks the file.
- A try that failed keeps its key, so the next one sends only the chunks that are missing and makes no second capture. Another file, a digest that does not match, a `409` or a `415` starts with a new key.
- Without a clear answer to `finalize`, the form says that it is not known whether the capture started.
- `platform.capture.storage_full` says that the server has no room now, and another `503` that the deployment takes no files now.
- A `413` for the opening says that the file is too large. A `413` for a chunk says that the server does not take pieces of 4 MiB and that its operator has to raise the limit, because the limit for a request can be lower than a chunk.
- "Stop sending" is there until the last chunk is sent. It sends no `finalize`, so there is no operation and no capture. Leaving the page does the same. The server removes the chunks when the session ends.
- The name of the file is never sent. After a reload the form does not know the file, so the user chooses it again and it is sent as a new one.

## Progress

- The page shows the status, the stage, the percentage, the warnings and the errors of the operation as the server sends them. Stage names are not mapped to local phases. The stage `analysis` alone has a sentence: the document is saved and its analysis still runs.
- It reads the operation and then follows its event stream. When the stream ends, fails or cannot open, the page reads the operation every 3 seconds until the operation ends. It says that it uses polling after a failure, but not when the stream closes normally.
- When a refusal has `Retry-After`, the next read waits at least that long.
- An operation with the origin `feed` says that it came from an entry of a feed, here and in the recent captures.
- A warning shows the sentence of the server and not its code, so a code that the client does not know stays readable.
- An older event never replaces a newer state, and an ended operation never runs again.

## Stopping

- "Stop…" appears while the operation runs and Platform says that it is `cancellable`. It asks first, then sends `POST /v1/operations/{id}/cancel`.
- The answer is the state of the operation and not a stop. The page says that the work still runs until the service confirms the stop, and it shows `cancelled` only when the server reports it.
- A `409` says that the capture can no longer be stopped. Without a clear answer, the page says that the outcome is not known. The question stays open in both cases.
- The server does not say that a stop was asked for, so this browser tab remembers it and does not offer the stop twice. Another tab or browser offers it again, and a second request changes nothing.

## The work of Channel Digests

- An operation of the kind `channel_digest.run` or `channel_digest.subscription.set` has its own title and its own words for a stop, and a link to the channel digests. What else it shows is in [channel-digests.md](channel-digests.md#a-digest-now).

## An import of an export

- An operation of the kind `social_export.import` or `ai_archive.import` has its own title and its own words for a stop. Its end leads to no reader.
- The operation does not name its provider. The [form of the import](social-posts.md#the-import-of-a-data-export) puts it into the address as `provider`, and the page then links to the data exports or the imports of that provider. Another value gives no link.

## Results

- An operation that succeeded and names a `knowledge.analysis` opens it in the reader automatically.
- An operation that partly succeeded shows its warnings and offers its analysis as a button.
- An operation that ended with a document and no analysis says that the archive does not show it. With the warning `knowledge.analysis.deferred` it says that the archive shows the document after the analysis.
- What an operation says about the deletion of its item is in [library-items.md](library-items.md).
- A failed or cancelled operation shows its errors.
- Retry appears on an ended operation only when the snapshot says `retryable` and this browser tab knows the submitted URL. Each click submits a new operation with a new key.

## Recent captures

- The list shows the state of one page of at most 20 operations of the kind `content.capture.submit`. The client does not fetch every operation to filter them.
- The name of a capture leads to its operation.
- If there are none, the page says so.
- An operation is not an analysis, so the list has no read state. The search and the reader have it.

Tests: `src/features/capture/capture-page.test.tsx`, `src/features/capture/capture-library.test.tsx`, `src/features/capture/capture-state.test.ts`, `src/features/capture/capture-intent.test.ts`, `src/features/capture/file-capture.test.tsx`, `src/features/capture/file-resume.test.tsx`, `e2e/file-capture.spec.ts`, `src/features/operations/operation-page.test.tsx`, `src/features/operations/operation-stop.test.tsx`, `src/features/operations/operation-import.test.tsx`, `src/features/operations/operation-wait.test.tsx`, `e2e/capture.spec.ts`, `src/features/operations/operation-state.test.ts`, `src/features/operations/operation-stream.test.ts`.
