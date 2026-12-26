import { describe, expect, it } from "vitest"
import { createGateway } from "./client"
import {
  baseDeps,
  envelope,
  expectHttpError,
  jsonResponse,
  scriptedFetch,
  sessionOf,
  settledRejection,
} from "./gateway-fixtures"

describe("issuing requests against the configured Edge API", () => {
  it("joins the base URL with the request path and passes the method", async () => {
    const script = scriptedFetch([() => jsonResponse(200)])
    const gateway = createGateway(baseDeps(script.fetchImpl))

    await gateway.request({ path: "/v1/capabilities" })

    expect(script.calls()).toBe(1)
    expect(script.inits[0].method).toBe("GET")
  })

  it("sends the session cookie of this origin and no Authorization header", async () => {
    const script = scriptedFetch([() => jsonResponse(200)])
    const gateway = createGateway({
      ...baseDeps(script.fetchImpl),
      session: sessionOf(),
    })

    await gateway.request({ path: "/v1/capabilities" })

    expect(script.inits[0].credentials).toBe("same-origin")
    expect(new Headers(script.inits[0].headers).get("authorization")).toBeNull()
  })

  it("omits the cookie when the gateway belongs to no session", async () => {
    const script = scriptedFetch([() => jsonResponse(200)])
    const gateway = createGateway(baseDeps(script.fetchImpl))

    await gateway.request({ path: "/v1/status" })

    expect(script.inits[0].credentials).toBe("omit")
  })

  it.each(["POST", "PUT", "PATCH", "DELETE"] as const)(
    "marks an unsafe %s as a request of the web client",
    async (method) => {
      const script = scriptedFetch([() => jsonResponse(204)])
      const gateway = createGateway(baseDeps(script.fetchImpl))

      await gateway.request({ path: "/v1/captures", method })

      expect(
        new Headers(script.inits[0].headers).get("x-ratatoskr-web-request")
      ).toBe("1")
    }
  )

  it("marks an upload chunk as a request of the web client too", async () => {
    const script = scriptedFetch([() => jsonResponse(204)])
    const gateway = createGateway(baseDeps(script.fetchImpl))

    await gateway.request({
      path: "/v1/blobs/chunks/0",
      method: "PUT",
      bytes: new Uint8Array([1]),
    })

    expect(
      new Headers(script.inits[0].headers).get("x-ratatoskr-web-request")
    ).toBe("1")
  })

  it.each([200, 201])("tells the caller the status %d", async (status) => {
    const script = scriptedFetch([() => jsonResponse(status, { id: 1 })])
    const gateway = createGateway(baseDeps(script.fetchImpl))
    const heard: number[] = []

    await gateway.request({
      path: "/v1/feeds",
      method: "POST",
      onStatus: (answered) => heard.push(answered),
    })

    expect(heard).toEqual([status])
  })

  it("tells no status of an answer that failed", async () => {
    const script = scriptedFetch([() => jsonResponse(409, envelope())])
    const gateway = createGateway(baseDeps(script.fetchImpl))
    const heard: number[] = []

    await settledRejection(
      gateway.request({
        path: "/v1/feeds",
        method: "POST",
        onStatus: (answered) => heard.push(answered),
      })
    )

    expect(heard).toEqual([])
  })

  it("does not mark a safe read", async () => {
    const script = scriptedFetch([() => jsonResponse(200)])
    const gateway = createGateway(baseDeps(script.fetchImpl))

    await gateway.request({ path: "/v1/capabilities" })

    expect(
      new Headers(script.inits[0].headers).get("x-ratatoskr-web-request")
    ).toBeNull()
  })

  it("carries the delay of a Retry-After header on the failure", async () => {
    const script = scriptedFetch([
      () => ({
        ...jsonResponse(429, envelope()),
        headers: new Headers({ "retry-after": "30" }),
      }),
    ])
    const gateway = createGateway(baseDeps(script.fetchImpl))

    const error = await settledRejection(
      gateway.request({ path: "/v1/sessions/browser", method: "POST" })
    )

    expect(error).toMatchObject({ status: 429, retryAfterSeconds: 30 })
  })
})

describe("bodies and answers", () => {
  it("serializes a JSON body and parses a JSON response", async () => {
    const script = scriptedFetch([
      () => jsonResponse(200, { api_version: "1", capabilities: [] }),
    ])
    const gateway = createGateway(baseDeps(script.fetchImpl))

    const payload = await gateway.request({
      path: "/v1/captures",
      method: "POST",
      body: { url: "https://example.org/article" },
      headers: { "Idempotency-Key": "key-1" },
    })

    const headers = new Headers(script.inits[0].headers)
    expect(headers.get("content-type")).toContain("application/json")
    expect(headers.get("idempotency-key")).toBe("key-1")
    expect(JSON.parse(String(script.inits[0].body))).toEqual({
      url: "https://example.org/article",
    })
    expect(payload).toEqual({ api_version: "1", capabilities: [] })
  })

  it("sends a bytes body unchanged as an octet stream", async () => {
    const script = scriptedFetch([() => jsonResponse(200, {})])
    const gateway = createGateway(baseDeps(script.fetchImpl))
    const bytes = new Uint8Array([0x23, 0x20, 0xc3, 0xa9])

    await gateway.request({ path: "/v1/blobs/chunks/0", method: "PUT", bytes })

    const headers = new Headers(script.inits[0].headers)
    expect(headers.get("content-type")).toBe("application/octet-stream")
    expect(script.inits[0].body).toBe(bytes)
  })

  it("resolves undefined for an empty success body instead of failing to parse", async () => {
    const script = scriptedFetch([() => jsonResponse(202)])
    const gateway = createGateway(baseDeps(script.fetchImpl))

    await expect(
      gateway.request({ path: "/v1/captures", method: "POST" })
    ).resolves.toBeUndefined()
  })

  it("normalizes a failed response through the envelope contract", async () => {
    const script = scriptedFetch([
      () =>
        jsonResponse(400, {
          ...envelope({ code: "platform.validation.failed" }),
          field_violations: [
            {
              code: "platform.capture.url_invalid",
              field_path: "/url",
              message: "No usable host.",
            },
          ],
        }),
    ])
    const gateway = createGateway(baseDeps(script.fetchImpl))

    const error = await settledRejection(
      gateway.request({ path: "/v1/captures", method: "POST" })
    )

    expect(error.kind).toBe("invalid")
    expectHttpError(error)
    expect(error.fieldViolations).toHaveLength(1)
  })
})
