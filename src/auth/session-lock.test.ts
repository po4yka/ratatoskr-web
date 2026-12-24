import { afterEach, describe, expect, it, vi } from "vitest"
import { exclusive } from "./session-lock"

describe("one session call at a time", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("runs the calls of one page one after the other, also after a failure", async () => {
    const events: string[] = []
    const call = (name: string, fails = false) =>
      exclusive(async () => {
        events.push(`${name} starts`)
        await Promise.resolve()
        events.push(`${name} ends`)
        if (fails) throw new Error(name)
        return name
      })

    const results = await Promise.allSettled([
      call("first", true),
      call("second"),
    ])

    expect(events).toEqual([
      "first starts",
      "first ends",
      "second starts",
      "second ends",
    ])
    expect(results.map((result) => result.status)).toEqual([
      "rejected",
      "fulfilled",
    ])
  })

  it("asks the browser for one lock over all tabs where it has them", async () => {
    const request = vi.fn((_name: string, run: () => Promise<unknown>) => run())
    vi.stubGlobal("navigator", { locks: { request } })

    await expect(exclusive(async () => "done")).resolves.toBe("done")
    expect(request).toHaveBeenCalledWith(
      "ratatoskr.session",
      expect.any(Function)
    )
  })
})
