# API gateway

The one module between every view and the Platform Edge API. It adds the access token, handles a `401`, retries what is safe, and turns each failure into one typed error.

## Requests

- A request goes to the configured base URL joined with the path. A body is sent as JSON and an answer is parsed as JSON. Raw bytes, such as an upload chunk, go unchanged as `application/octet-stream`.
- An empty success answer gives `undefined`, not a parse error. A success answer with a body that is not JSON is a `terminal` failure.
- Before each attempt the gateway reads the token from the token source and sends it as a bearer credential in `Authorization`. Without a token it sends no such header.

## A 401 answer

- The gateway tries one credential refresh. Requests that get a `401` while a refresh runs share it, so ten of them cause one refresh.
- After a successful refresh, each request is sent again once. If that also gets a `401`, the caller gets `unauthenticated` and no second refresh starts.
- If the refresh reports that the credential is not valid, every waiting request fails with `revoked` and the session-clearing hook runs exactly once.
- If the refresh fails because of the network, the waiting requests fail with `offline` and the session stays.
- Today the client has no refresh call, so its refresh always reports a rejected credential. See [session-auth.md](session-auth.md).

## Retries

- Only `GET`, `HEAD` and `OPTIONS` are retried. A changing method is sent once.
- A retry follows a network error, a `5xx`, or a `429` whose error envelope says `retryable: true`. An envelope with `retryable: false` always stops the retry.
- A request makes at most 3 attempts by default. The bound is configurable. The wait starts at 150 ms, doubles each time and never exceeds 2 seconds.
- After the last attempt, the caller gets the last failure.

## Failure kinds

Each failure has exactly one kind:

| Kind | Cause |
|---|---|
| `offline` | No answer arrived |
| `invalid` | `400` |
| `unauthenticated` | `401` |
| `revoked` | The refresh was refused |
| `forbidden` | `403` |
| `not-found` | `404` |
| `unsupported` | `501` |
| `terminal` | Every other status |
| `partial` | Not from HTTP: reserved for a view that reads a partly succeeded operation |

- The error carries the fields that the `ErrorEnvelope` had: `code`, `message`, `retryable`, `field_violations`, `correlation_id` and `trace_id`.
- Without a readable envelope, the status alone decides the kind, and no field is invented.

## Cancellation

- The caller's abort signal goes to every attempt, also to the one after a refresh.
- An abort rejects with the reason of the caller. It is not retried, does not start a refresh and is not turned into a gateway error.

## Cache keys

- A key comes from an API path template and its parameters. The same input always gives an equal key, whatever the order of the parameters, and different parameters give different keys.
- A path parameter becomes its own segment: `/v1/operations/{operation_id}` gives a key that ends with the id. A missing or unknown path parameter is an error.
- Templates are typed by the generated contract, so a removed route fails the build.

Tests: `src/api/gateway/client.test.ts`, `src/api/gateway/client.refresh.test.ts`, `src/api/gateway/client.retry-abort.test.ts`, `src/api/gateway/errors.test.ts`, `src/api/gateway/query-keys.test.ts`, `src/api/gateway/refresh.test.ts`, `src/api/gateway/retry.test.ts`.
