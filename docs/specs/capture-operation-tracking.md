# Capture and operation tracking

How a user submits a URL on `/capture` and follows the result on `/operations/{id}`.

## Submitting

- The form shows only when the deployment has `content.submit`.
- The value must be an HTTP or HTTPS URL with a host. Anything else gives an error in the form and sends no request.
- The request is `POST /v1/captures` with an `Idempotency-Key`. When the submission of a URL fails, the next try with the same URL sends the same key, so the server makes one operation.

## Progress

- The page shows the status, the stage, the percentage, the warnings and the errors of the operation as the server sends them. Stage names are not mapped to local phases. The stage `analysis` alone has a sentence: the document is saved and its analysis still runs.
- It reads the operation and then follows its event stream. When the stream ends, fails or cannot open, the page reads the operation every 3 seconds until the operation ends. It says that it uses polling after a failure, but not when the stream closes normally.
- When a refusal has `Retry-After`, the next read waits at least that long.
- A warning shows the sentence of the server and not its code, so a code that the client does not know stays readable.
- An older event never replaces a newer state, and an ended operation never runs again.

## Stopping

- "Stop…" appears while the operation runs and Platform says that it is `cancellable`. It asks first, then sends `POST /v1/operations/{id}/cancel`.
- The answer is the state of the operation and not a stop. The page says that the work still runs until the service confirms the stop, and it shows `cancelled` only when the server reports it.
- A `409` says that the capture can no longer be stopped. Without a clear answer, the page says that the outcome is not known. The question stays open in both cases.
- The server does not say that a stop was asked for, so this browser tab remembers it and does not offer the stop twice. Another tab or browser offers it again, and a second request changes nothing.

## Results

- An operation that succeeded and names a `knowledge.analysis` opens it in the reader automatically.
- An operation that partly succeeded shows its warnings and offers its analysis as a button.
- An operation that ended with a document and no analysis says that the archive does not show it. With the warning `knowledge.analysis.deferred` it says that the archive shows the document after the analysis.
- A failed or cancelled operation shows its errors.
- Retry appears on an ended operation only when the snapshot says `retryable` and this browser tab knows the submitted URL. Each click submits a new operation with a new key.

## Recent captures

- The list shows the state of one page of at most 20 operations of the kind `content.capture.submit`. The client does not fetch every operation to filter them.
- The name of a capture leads to its operation.
- If there are none, the page says so.
- An operation is not an analysis, so the list has no read state. The search and the reader have it.

Tests: `src/features/capture/capture-page.test.tsx`, `src/features/capture/capture-library.test.tsx`, `src/features/capture/capture-state.test.ts`, `src/features/capture/capture-intent.test.ts`, `src/features/operations/operation-page.test.tsx`, `src/features/operations/operation-stop.test.tsx`, `src/features/operations/operation-wait.test.tsx`, `e2e/capture.spec.ts`, `src/features/operations/operation-state.test.ts`, `src/features/operations/operation-stream.test.ts`.
