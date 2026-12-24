import { beforeEach, describe, expect, it, vi } from "vitest"
import { createSessionRecord } from "./session-record"

const HOUR = 60 * 60 * 1000
const NOW = Date.UTC(2026, 11, 24)
const mark = (sessionId: string, refreshedAt = NOW) => ({
  sessionId,
  userId: "user-1",
  refreshedAt,
})

/** What the browser does in this tab after another tab wrote `key`. */
function fromAnotherTab(change: () => void) {
  change()
  window.dispatchEvent(new StorageEvent("storage"))
}

describe("the record of the session that all tabs share", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("holds the session, its user and the time of the refresh, and no credential", () => {
    createSessionRecord().write(mark("session-1"))

    expect(Object.values({ ...localStorage })).toEqual([
      JSON.stringify({
        sessionId: "session-1",
        userId: "user-1",
        refreshedAt: NOW,
      }),
    ])
  })

  it("changes its generation with every write, and another tab sees it", () => {
    const here = createSessionRecord()
    const there = createSessionRecord()
    here.write(mark("session-1"))
    const before = there.generation()

    here.write(mark("session-1", NOW + 1))
    expect(there.generation()).not.toBe(before)
    expect(there.generation()).toBe(here.generation())

    here.clear()
    expect(there.generation()).toBeNull()
  })

  it("wants a refresh once a day, and when it does not know the last one", () => {
    const record = createSessionRecord()
    expect(record.refreshIsDue(NOW)).toBe(true)

    record.write(mark("session-1"))
    expect(record.refreshIsDue(NOW + 23 * HOUR)).toBe(false)
    expect(record.refreshIsDue(NOW + 24 * HOUR)).toBe(true)
    // A clock that went back must not postpone the refresh.
    expect(record.refreshIsDue(NOW - HOUR)).toBe(true)

    localStorage.setItem(Object.keys({ ...localStorage })[0], "not json")
    expect(record.refreshIsDue(NOW)).toBe(true)
  })

  it("tells a tab that another one signed out or signed in, and not about a refresh", () => {
    const other = createSessionRecord()
    other.write(mark("session-1"))
    const record = createSessionRecord()
    const listener = vi.fn()
    const stop = record.watch(listener)

    fromAnotherTab(() => other.write(mark("session-1", NOW + HOUR)))
    expect(listener).not.toHaveBeenCalled()

    fromAnotherTab(() => other.clear())
    fromAnotherTab(() => other.write(mark("session-2")))
    expect(listener.mock.calls).toEqual([
      ["signed-out", "user-1"],
      ["replaced", null],
    ])

    stop()
    fromAnotherTab(() => other.clear())
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it("tells an end by the server apart from a sign-out, and names the user", () => {
    const other = createSessionRecord()
    other.write(mark("session-1"))
    const record = createSessionRecord()
    const listener = vi.fn()
    record.watch(listener)
    expect(record.userId()).toBe("user-1")

    fromAnotherTab(() => other.end())

    expect(listener.mock.calls).toEqual([["ended", "user-1"]])
    expect(record.generation()).toBeNull()
    expect(record.userId()).toBeNull()
    expect(record.refreshIsDue(NOW)).toBe(true)
  })

  it("does not report what this tab wrote itself", () => {
    const record = createSessionRecord()
    const listener = vi.fn()
    record.watch(listener)

    record.write(mark("session-1"))
    window.dispatchEvent(new Event("pageshow"))
    record.clear()
    window.dispatchEvent(new Event("pageshow"))

    expect(listener).not.toHaveBeenCalled()
  })

  it("notices a sign-out it slept through when the page comes back", () => {
    const other = createSessionRecord()
    other.write(mark("session-1"))
    const listener = vi.fn()
    createSessionRecord().watch(listener)

    // A page in the back/forward cache gets no storage event.
    other.clear()
    window.dispatchEvent(new Event("pageshow"))

    expect(listener.mock.calls).toEqual([["signed-out", "user-1"]])
  })

  it("works without storage", () => {
    const denied = vi
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new DOMException("denied", "SecurityError")
      })
    const alsoDenied = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new DOMException("denied", "SecurityError")
      })
    const record = createSessionRecord()
    const listener = vi.fn()
    record.watch(listener)

    record.write(mark("session-1"))
    window.dispatchEvent(new Event("pageshow"))

    expect(record.generation()).toBeNull()
    expect(listener).not.toHaveBeenCalled()
    denied.mockRestore()
    alsoDenied.mockRestore()
  })
})
