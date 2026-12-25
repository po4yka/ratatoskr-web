import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { askPatiently } from "./patient-request"

const limited = (retryAfterSeconds?: number) => ({
  kind: "terminal",
  status: 429,
  retryAfterSeconds,
})

/** A request that fails with these answers first. */
function requestAfter(...failures: unknown[]) {
  const send = vi.fn(async () => {
    if (failures.length > 0) throw failures.shift()
    return "answer"
  })
  const waits: (number | null)[] = []
  const stop = new AbortController()
  const result = askPatiently(send, {
    signal: stop.signal,
    onWait: (seconds) => waits.push(seconds),
  })
  // The test looks at the failure later.
  result.catch(() => {})
  return { send, waits, stop, result }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe("a request above the limit of the user", () => {
  it("goes again after the seconds of the answer, and not before", async () => {
    const { send, waits, result } = requestAfter(limited(7))
    await vi.advanceTimersByTimeAsync(6_999)
    expect(send).toHaveBeenCalledTimes(1)
    expect(waits).toEqual([7])
    await vi.advanceTimersByTimeAsync(1)
    await expect(result).resolves.toBe("answer")
    expect(waits).toEqual([7, null])
  })

  it("waits a minute when the answer names no time", async () => {
    const { send, waits } = requestAfter(limited())
    await vi.advanceTimersByTimeAsync(59_999)
    expect(send).toHaveBeenCalledTimes(1)
    expect(waits).toEqual([60])
  })

  it("does not send at once after zero seconds", async () => {
    const { send } = requestAfter(limited(0))
    await vi.advanceTimersByTimeAsync(999)
    expect(send).toHaveBeenCalledTimes(1)
  })

  it("gives up when the waits together are too long", async () => {
    const many = Array.from({ length: 9 }, () => limited(60))
    const { send, result } = requestAfter(...many)
    await vi.advanceTimersByTimeAsync(20 * 60_000)
    await expect(result).rejects.toMatchObject({ status: 429 })
    // Five minutes, and one request before them.
    expect(send).toHaveBeenCalledTimes(6)
  })

  it("does not begin a wait that is too long", async () => {
    const { waits, result } = requestAfter(limited(301))
    await expect(result).rejects.toMatchObject({ retryAfterSeconds: 301 })
    expect(waits).toEqual([])
  })

  it("ends the wait with a stop, and sends nothing after it", async () => {
    const { send, stop, waits, result } = requestAfter(limited(60))
    await vi.advanceTimersByTimeAsync(1_000)
    stop.abort()
    await expect(result).rejects.toMatchObject({ name: "AbortError" })
    await vi.advanceTimersByTimeAsync(60_000)
    expect(send).toHaveBeenCalledTimes(1)
    expect(waits).toEqual([60, null])
  })

  it("leaves every other failure to its caller", async () => {
    const { send, result } = requestAfter({ kind: "terminal", status: 503 })
    await expect(result).rejects.toMatchObject({ status: 503 })
    expect(send).toHaveBeenCalledTimes(1)
  })
})
