/* eslint-disable max-lines -- gateway keeps auth, retry, JSON, and stream boundary together. */
import {
  normalizeHttpFailure,
  parseBodyText,
  readEnvelopeDetail,
} from "./errors"
import type { ApiOfflineError, HttpApiError } from "./errors"
import { createRecovery, type RecoveryState, type SessionLink } from "./refresh"
import {
  defaultSleep,
  isSafeMethod,
  sendWithBoundedRetries,
  type AttemptOutcome,
} from "./retry"

/**
 * Structural stand-ins for fetch and Response, so tests inject plain objects
 * and the browser's real ones satisfy the same shapes.
 */
export type GatewayFetch = (
  url: string,
  init: RequestInit
) => Promise<JsonLikeResponse>

export interface JsonLikeResponse {
  ok: boolean
  status: number
  headers: { get(name: string): string | null }
  text(): Promise<string>
  body?: ReadableStream<Uint8Array> | null
}

export type { SessionLink } from "./refresh"

export type GatewayMethod =
  "GET" | "POST" | "PUT" | "DELETE" | "PATCH" | "HEAD" | "OPTIONS"

export interface GatewayRequest {
  path: string
  method?: GatewayMethod
  /** A JSON-serializable request body. */
  body?: unknown
  /** Raw bytes sent unchanged as `application/octet-stream`, such as one upload chunk. */
  bytes?: Uint8Array<ArrayBuffer>
  query?: Record<string, string | number | boolean>
  /** Extra headers, e.g. an Idempotency-Key supplied by the calling feature. */
  headers?: Record<string, string>
  /** Caller cancellation, honoured on every attempt including replays. */
  signal?: AbortSignal
  /**
   * `false` for the calls that open, refresh or end the session: there a 401
   * is the answer itself and not a reason to refresh.
   */
  recover?: false
  /**
   * Lets the call finish when the page goes away. A lost answer would lose the
   * new cookie while the server has already replaced the old one.
   */
  keepalive?: boolean
  /** Hears the status of a success, for a route where two of them differ. */
  onStatus?: (status: number) => void
}

export interface Gateway {
  /** Resolve with the parsed JSON payload, or undefined for an empty body. */
  request<T = unknown>(req: GatewayRequest): Promise<T | undefined>
  /** Open an authenticated read stream; callers own framing and cancellation. */
  stream?(req: GatewayRequest): Promise<ReadableStream<Uint8Array>>
}

export interface GatewayDeps {
  baseUrl: string
  /**
   * The session of the browser, whose cookie goes with every request. Without
   * it the gateway is anonymous and sends no cookie.
   */
  session?: SessionLink
  fetchImpl?: GatewayFetch
  sleep?: (ms: number) => Promise<void>
  /** Total transport attempts per request. Default 3. */
  attempts?: number
}

const DEFAULT_ATTEMPTS = 3

/**
 * Marks an unsafe request as one of a page of this client. Another origin
 * cannot send it, so Platform refuses a forged request with the cookie.
 */
const WEB_REQUEST_HEADER = "X-Ratatoskr-Web-Request"

/** Marks a transport-level loss: no answer arrived at all. */
class TransportLost {
  readonly cause: unknown

  constructor(cause: unknown) {
    this.cause = cause
  }
}

function abortOf(signal: AbortSignal): unknown {
  return signal.reason ?? new DOMException("Aborted.", "AbortError")
}

function isAbort(cause: unknown, signal: AbortSignal | undefined): boolean {
  if (signal !== undefined && cause === signal.reason) return true
  return cause instanceof Error && cause.name === "AbortError"
}

function buildUrl(baseUrl: string, request: GatewayRequest): string {
  const joined = `${baseUrl.replace(/\/$/, "")}${request.path}`
  if (request.query === undefined) return joined

  const search = new URLSearchParams()
  for (const key of Object.keys(request.query).sort()) {
    search.set(key, String(request.query[key]))
  }

  return `${joined}?${search.toString()}`
}

async function parseSuccessBody<T>(
  status: number,
  response: JsonLikeResponse
): Promise<T | undefined> {
  const text = await response.text()
  if (text.length === 0) return undefined

  try {
    return JSON.parse(text) as T
  } catch {
    // A 2xx answer this client cannot read is a broken deployment, not noise.
    throw normalizeHttpFailure(status, undefined)
  }
}

/** Whole seconds only: Edge sends no other form. */
function readRetryAfter(response: JsonLikeResponse): number | undefined {
  const value = response.headers.get("retry-after")
  return value !== null && /^\d+$/.test(value) ? Number(value) : undefined
}

/**
 * One request's identity and everything it accumulates across attempts:
 * its fixed coordinates, how far its recovery from a 401 is, and the last
 * failure.
 */
interface Attempt<T> {
  request: GatewayRequest
  method: GatewayMethod
  url: string
  recovery: RecoveryState
  errorJson?: unknown
  retryAfterSeconds?: number
  payload?: T | undefined
}

function buildInit(
  { request, method }: Attempt<unknown>,
  credentials: RequestCredentials
): RequestInit {
  const headers: Record<string, string> = { ...request.headers }
  if (!isSafeMethod(method)) headers[WEB_REQUEST_HEADER] = "1"
  const init: RequestInit = {
    method,
    headers,
    credentials,
    signal: request.signal,
  }
  if (request.keepalive === true) init.keepalive = true
  if (request.bytes !== undefined) {
    headers["Content-Type"] = "application/octet-stream"
    init.body = request.bytes
  } else if (request.body !== undefined) {
    headers["Content-Type"] = "application/json"
    init.body = JSON.stringify(request.body)
  }
  return init
}

function classifyFailure<T>(
  outcome: AttemptOutcome,
  attempt: Attempt<T>
): ApiOfflineError | HttpApiError {
  if (outcome.networkError === true) return { kind: "offline" }
  const failure = normalizeHttpFailure(outcome.status ?? 0, attempt.errorJson)
  return attempt.retryAfterSeconds === undefined
    ? failure
    : { ...failure, retryAfterSeconds: attempt.retryAfterSeconds }
}

export function createGateway(deps: GatewayDeps): Gateway {
  const fetchImpl = deps.fetchImpl ?? ((url, init) => fetch(url, init))
  const sleep = deps.sleep ?? defaultSleep
  const attempts = deps.attempts ?? DEFAULT_ATTEMPTS

  const { session } = deps
  const recovers = createRecovery(session)
  const credentials = session === undefined ? "omit" : "same-origin"

  function startAttempt<T>(request: GatewayRequest): Attempt<T> {
    return {
      request,
      method: request.method ?? "GET",
      url: buildUrl(deps.baseUrl, request),
      recovery: { sentWith: null, rejoined: false },
    }
  }

  /** One exchange with the transport. Caller aborts rethrow untouched. */
  async function exchange(
    attempt: Attempt<unknown>
  ): Promise<JsonLikeResponse> {
    const init = buildInit(attempt, credentials)
    attempt.recovery.sentWith = session?.generation() ?? null
    try {
      return await fetchImpl(attempt.url, init)
    } catch (cause) {
      if (isAbort(cause, init.signal as AbortSignal | undefined)) throw cause
      throw new TransportLost(cause)
    }
  }

  /** Send the request, and again as long as a 401 can be recovered from. */
  async function send(attempt: Attempt<unknown>): Promise<JsonLikeResponse> {
    for (;;) {
      const response = await exchange(attempt)
      // The transport may not honour the signal; this client does.
      const { signal, recover } = attempt.request
      if (signal?.aborted) throw abortOf(signal)
      if (response.status !== 401 || recover === false) return response
      if (!(await recovers(attempt.recovery))) return response
    }
  }

  async function failureOutcome<T>(
    response: JsonLikeResponse,
    attempt: Attempt<T>
  ): Promise<AttemptOutcome> {
    const errorJson = parseBodyText(await response.text())
    attempt.errorJson = errorJson
    attempt.retryAfterSeconds = readRetryAfter(response)
    return {
      settled: false,
      method: attempt.method,
      status: response.status,
      detail: readEnvelopeDetail(errorJson),
      retryAfterSeconds: attempt.retryAfterSeconds,
    }
  }

  async function attemptOnce<T>(attempt: Attempt<T>): Promise<AttemptOutcome> {
    let response: JsonLikeResponse
    try {
      response = await send(attempt)
    } catch (cause) {
      if (cause instanceof TransportLost) {
        return { settled: false, method: attempt.method, networkError: true }
      }
      throw cause
    }

    if (!response.ok) return failureOutcome(response, attempt)

    attempt.payload = await parseSuccessBody<T>(response.status, response)
    attempt.request.onStatus?.(response.status)
    return { settled: true, method: attempt.method }
  }

  return {
    async request<T = unknown>(
      request: GatewayRequest
    ): Promise<T | undefined> {
      const attempt = startAttempt<T>(request)

      const result = await sendWithBoundedRetries({
        attempts,
        sleep,
        attempt: () => attemptOnce(attempt),
      })

      if (!result.outcome.settled)
        throw classifyFailure(result.outcome, attempt)

      return attempt.payload
    },
    async stream(request: GatewayRequest): Promise<ReadableStream<Uint8Array>> {
      const attempt = startAttempt<unknown>(request)
      let response: JsonLikeResponse
      try {
        response = await send(attempt)
      } catch (cause) {
        if (cause instanceof TransportLost) throw { kind: "offline" }
        throw cause
      }
      if (!response.ok)
        throw classifyFailure(await failureOutcome(response, attempt), attempt)
      if (response.body === null || response.body === undefined)
        throw new Error("The stream did not open.")
      return response.body
    },
  }
}
