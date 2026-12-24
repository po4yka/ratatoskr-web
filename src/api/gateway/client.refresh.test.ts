import { describe, expect, it, vi } from "vitest"
import { createGateway } from "./client"
import type { RefreshResult } from "./refresh"
import {
  baseDeps,
  envelope,
  jsonResponse,
  scriptedFetch,
  sessionOf,
  settledRejection,
} from "./gateway-fixtures"

const refused = () => jsonResponse(401, envelope())
const accepted = () => jsonResponse(200, { capabilities: [] })

describe("session refresh through the gateway", () => {
  it("refreshes and reopens a progress stream after a 401", async () => {
    const body = new ReadableStream<Uint8Array>()
    const script = scriptedFetch([
      refused,
      () => ({ ...jsonResponse(200), body }),
    ])
    const refresh = vi.fn(async (): Promise<RefreshResult> => ({
      status: "refreshed",
    }))
    const gateway = createGateway({
      ...baseDeps(script.fetchImpl),
      session: sessionOf({ refresh }),
    })

    await expect(
      gateway.stream?.({ path: "/v1/operations/operation-1/events" })
    ).resolves.toBe(body)
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(script.calls()).toBe(2)
  })

  it("refreshes exactly once for concurrent 401s and replays every waiter", async () => {
    let releaseRefresh!: () => void
    const refreshed = new Promise<void>((resolve) => {
      releaseRefresh = resolve
    })
    const refresh = vi.fn(async (): Promise<RefreshResult> => {
      await refreshed
      return { status: "refreshed" }
    })
    const script = scriptedFetch([refused, refused, refused, accepted])
    const gateway = createGateway({
      ...baseDeps(script.fetchImpl),
      session: sessionOf({ refresh }),
    })

    const pending = [1, 2, 3].map(() =>
      gateway.request({ path: "/v1/capabilities" })
    )
    releaseRefresh()
    const results = await Promise.all(pending)

    expect(refresh).toHaveBeenCalledTimes(1)
    expect(results.every((payload) => payload !== undefined)).toBe(true)
    expect(script.calls()).toBe(6)
  })

  it("surfaces unauthenticated when a request is refused again after a successful refresh", async () => {
    const script = scriptedFetch([refused, refused])
    const session = sessionOf()
    const gateway = createGateway({ ...baseDeps(script.fetchImpl), session })

    const error = await settledRejection(
      gateway.request({ path: "/v1/capabilities" })
    )

    expect(error.kind).toBe("unauthenticated")
    expect(session.refresh).toHaveBeenCalledTimes(1)
    expect(session.onEnded).not.toHaveBeenCalled()
    expect(script.calls()).toBe(2)
  })

  it("repeats the request once after a refused refresh, because another tab can hold the new cookie", async () => {
    const script = scriptedFetch([refused, accepted])
    const session = sessionOf({
      refresh: async () => ({ status: "refused" }),
    })
    const gateway = createGateway({ ...baseDeps(script.fetchImpl), session })

    await expect(
      gateway.request({ path: "/v1/capabilities" })
    ).resolves.toEqual({ capabilities: [] })
    expect(script.calls()).toBe(2)
    expect(session.onEnded).not.toHaveBeenCalled()
  })

  it("ends the session once for all waiters when the repeated requests are refused too", async () => {
    const script = scriptedFetch([refused])
    const session = sessionOf({
      refresh: async () => ({ status: "refused" }),
    })
    const gateway = createGateway({ ...baseDeps(script.fetchImpl), session })

    const errors = await Promise.all(
      [1, 2, 3].map(() =>
        settledRejection(gateway.request({ path: "/v1/capabilities" }))
      )
    )

    expect(errors.map((error) => error.kind)).toEqual([
      "revoked",
      "revoked",
      "revoked",
    ])
    expect(script.calls()).toBe(6)
    expect(session.onEnded).toHaveBeenCalledTimes(1)
  })

  it("does not end a session that started while the last repeat ran", async () => {
    let generation = "before"
    const session = sessionOf({
      generation: () => generation,
      refresh: async () => ({ status: "refused" }),
    })
    const script = scriptedFetch([
      refused,
      () => {
        generation = "signed-in-again"
        return refused()
      },
    ])
    const gateway = createGateway({ ...baseDeps(script.fetchImpl), session })

    const error = await settledRejection(
      gateway.request({ path: "/v1/capabilities" })
    )

    expect(error.kind).toBe("unauthenticated")
    expect(session.onEnded).not.toHaveBeenCalled()
  })
})

describe("a 401 that is not the end of the session", () => {
  it("only repeats a request when the session was renewed while the request ran", async () => {
    let generation = "before"
    const session = sessionOf({ generation: () => generation })
    const script = scriptedFetch([
      () => {
        generation = "after"
        return refused()
      },
      accepted,
    ])
    const gateway = createGateway({ ...baseDeps(script.fetchImpl), session })

    await gateway.request({ path: "/v1/capabilities" })

    expect(session.refresh).not.toHaveBeenCalled()
    expect(script.calls()).toBe(2)
  })

  it("passes on why a refresh failed and leaves the session alone", async () => {
    const script = scriptedFetch([refused])
    const session = sessionOf({
      refresh: async () => ({
        status: "failed",
        error: { kind: "terminal", status: 504 },
      }),
    })
    const gateway = createGateway({ ...baseDeps(script.fetchImpl), session })

    const error = await settledRejection(
      gateway.request({ path: "/v1/capabilities" })
    )

    expect(error).toEqual({ kind: "terminal", status: 504 })
    expect(script.calls()).toBe(1)
    expect(session.onEnded).not.toHaveBeenCalled()
  })

  it("takes a 401 as the answer when the request asks for no recovery", async () => {
    const script = scriptedFetch([refused])
    const session = sessionOf()
    const gateway = createGateway({ ...baseDeps(script.fetchImpl), session })

    const error = await settledRejection(
      gateway.request({
        path: "/v1/sessions/browser",
        method: "POST",
        recover: false,
      })
    )

    expect(error.kind).toBe("unauthenticated")
    expect(session.refresh).not.toHaveBeenCalled()
    expect(script.calls()).toBe(1)
  })
})
