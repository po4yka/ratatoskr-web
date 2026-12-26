# API gateway

The one module between every view and the Platform Edge API. It sends the session cookie, handles a `401`, retries what is safe, and turns each failure into one typed error.

## Requests

- A request goes to its path at the origin of the page. A body is sent as JSON and an answer is parsed as JSON. Raw bytes, such as an upload chunk, go unchanged as `application/octet-stream`.
- An empty success answer gives `undefined`, not a parse error. A success answer with a body that is not JSON is a `terminal` failure.
- A caller can ask for the status of a success, for a route where a `200` and a `201` differ. It hears nothing when the request fails.
- The browser adds the session cookie. The gateway sends no `Authorization` header. The gateway of `/status` belongs to no session and leaves the cookie out.
- Every method except `GET`, `HEAD` and `OPTIONS` carries `X-Ratatoskr-Web-Request: 1`. Platform refuses a changing request with the cookie that does not have it.

## A 401 answer

All tabs of a browser share one cookie, so a `401` can mean that another tab has just replaced it.

- If any tab signed in, refreshed or signed out while the request ran, the request is sent again first, without a refresh.
- Otherwise the gateway refreshes the session once. Requests that get a `401` while a refresh runs share it, so ten of them cause one refresh. A tab that waited while another one refreshed does not refresh again.
- After the refresh each request is sent again once, also when the server refused the refresh.
- If that request gets a `401` after a successful refresh, the caller gets `unauthenticated`, and the session stays.
- If it gets a `401` after a refused refresh, the session is over: every waiting request fails with `revoked`, and the hook that ends the session runs exactly once. It does not run when the session changed meanwhile.
- A refresh counts as refused after a `401`, a `403`, or a `404` with `platform.route.not_found`. After any other failure the waiting requests fail with that failure, or with `offline` when no answer came, and the session stays.
- The calls that open, refresh and end the session take a `401` as their answer. See [session-auth.md](session-auth.md).

## Retries

- Only `GET`, `HEAD` and `OPTIONS` are retried. A changing method is sent once.
- A retry follows a network error, a `5xx`, or a `429` whose error envelope says `retryable: true`. An envelope with `retryable: false` always stops the retry.
- A request makes at most 3 attempts by default. The bound is configurable. The wait starts at 150 ms, doubles each time and never exceeds 2 seconds.
- When the answer has `Retry-After`, the wait is at least that long. If it is longer than 5 seconds, the gateway does not retry, and the caller gets the failure with `retryAfterSeconds`.
- After the last attempt, the caller gets the last failure.

## Failure kinds

Each failure has exactly one kind:

| Kind | Cause |
|---|---|
| `offline` | No answer arrived |
| `invalid` | `400` |
| `unauthenticated` | `401` |
| `revoked` | The session, the refresh and the repeated request were refused |
| `forbidden` | `403` |
| `not-found` | `404` |
| `unsupported` | `501` |
| `terminal` | Every other status |
| `partial` | Not from HTTP: reserved for a view that reads a partly succeeded operation |

- The error carries the fields that the `ErrorEnvelope` had: `code`, `message`, `retryable`, `field_violations`, `correlation_id` and `trace_id`.
- A `Retry-After` header with whole seconds is on the error as `retryAfterSeconds`.
- Without a readable envelope, the status alone decides the kind, and no field is invented.

## Cancellation

- The caller's abort signal goes to every attempt, also to the one after a refresh.
- An abort rejects with the reason of the caller. It is not retried, does not start a refresh and is not turned into a gateway error.

## Cache keys

- A key comes from an API path template and its parameters. The same input always gives an equal key, whatever the order of the parameters, and different parameters give different keys.
- A path parameter becomes its own segment: `/v1/operations/{operation_id}` gives a key that ends with the id. A missing or unknown path parameter is an error.
- Templates are typed by the generated contract, so a removed route fails the build.

Tests: `src/api/gateway/client.test.ts`, `src/api/gateway/client.refresh.test.ts`, `src/api/gateway/client.retry-abort.test.ts`, `src/api/gateway/errors.test.ts`, `src/api/gateway/query-keys.test.ts`, `src/api/gateway/refresh.test.ts`, `src/api/gateway/retry.test.ts`.
