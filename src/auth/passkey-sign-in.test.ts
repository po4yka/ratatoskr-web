import { afterEach, beforeEach, describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import type { ApiError } from "@/api/gateway/errors"
import {
  credentialOf,
  domError,
  removeAuthenticator,
  stubAuthenticator,
} from "./authenticator-fixtures"
import { offline, session, setUp, unauthenticated } from "./provider-fixtures"

const CHALLENGES = "/v1/sessions/passkey/challenges"
const SIGN_IN = "/v1/sessions/passkey"
const challenge = {
  challenge_id: "018f0000-0000-7000-8000-00000000e001",
  public_key: { challenge: "synthetic" },
  expires_at: "2026-12-24T00:05:00Z",
}
const signature = { id: "synthetic-passkey", type: "public-key" }
const missing: ApiError = {
  kind: "not-found",
  status: 404,
  code: "platform.route.not_found",
}
const tooMany: ApiError = {
  kind: "terminal",
  status: 429,
  retryAfterSeconds: 9,
}

/** The routes of a passkey sign-in, with a failure where the test wants one. */
function setUpPasskeys(failures: Record<string, ApiError> = {}) {
  return setUp(async ({ path }: GatewayRequest) => {
    if (failures[path]) throw failures[path]
    if (path === CHALLENGES) return challenge
    return path === SIGN_IN || path.endsWith("/refresh") ? session : {}
  })
}
const never = () => new AbortController().signal

beforeEach(() => localStorage.clear())
afterEach(removeAuthenticator)

describe("the sign-in with a passkey", () => {
  it("lets the authenticator answer the challenge and opens the session", async () => {
    const { get } = stubAuthenticator({
      get: async () => credentialOf(signature),
    })
    const { provider, record, calls } = setUpPasskeys()
    const signal = never()

    await expect(provider.signInWithPasskey(signal)).resolves.toEqual({
      status: "signed-in",
    })

    expect(get).toHaveBeenCalledWith({
      publicKey: { request: challenge.public_key },
      signal,
    })
    expect(calls.map(({ path }) => path)).toEqual([
      CHALLENGES,
      SIGN_IN,
      "/v1/capabilities",
    ])
    expect(calls[1]).toMatchObject({
      method: "POST",
      recover: false,
      body: { challenge_id: challenge.challenge_id, credential: signature },
    })
    expect(record.userId()).toBe(session.user_id)
  })

  it("does not hold up the other tabs while the person decides", async () => {
    stubAuthenticator({ get: () => new Promise(() => undefined) })
    const { provider, calls } = setUpPasskeys()
    void provider.signInWithPasskey(never())
    await Promise.resolve()

    await expect(provider.refresh()).resolves.toEqual({ status: "refreshed" })
    expect(calls.map(({ path }) => path)).not.toContain(SIGN_IN)
  })

  it.each([
    ["not-configured", { [CHALLENGES]: missing }],
    ["rate-limited", { [CHALLENGES]: tooMany }],
    ["unreachable", { [CHALLENGES]: offline }],
    ["refused", { [SIGN_IN]: unauthenticated }],
    ["unreachable", { [SIGN_IN]: offline }],
    ["cookie-refused", { "/v1/capabilities": unauthenticated }],
  ])("answers %s for %j", async (status, failures) => {
    stubAuthenticator({ get: async () => credentialOf(signature) })
    const { provider } = setUpPasskeys(failures)

    await expect(provider.signInWithPasskey(never())).resolves.toMatchObject({
      status,
    })
  })

  it.each([
    ["cancelled", domError("NotAllowedError")],
    ["cancelled", domError("AbortError")],
    ["wrong-origin", domError("SecurityError")],
    ["failed", domError("UnknownError")],
  ])("answers %s for the browser failure %s", async (status, failure) => {
    stubAuthenticator({ get: () => Promise.reject(failure) })
    const { provider, calls } = setUpPasskeys()

    await expect(provider.signInWithPasskey(never())).resolves.toEqual({
      status,
    })
    expect(calls.map(({ path }) => path)).toEqual([CHALLENGES])
  })

  it("opens no session after the page has gone", async () => {
    const page = new AbortController()
    stubAuthenticator({
      get: async () => {
        page.abort()
        return credentialOf(signature)
      },
    })
    const { provider, calls } = setUpPasskeys()

    await expect(provider.signInWithPasskey(page.signal)).resolves.toEqual({
      status: "cancelled",
    })
    expect(calls.map(({ path }) => path)).toEqual([CHALLENGES])
  })
})
