import { describe, expect, it } from "vitest"
import { isUnclear } from "./request-failure"

describe("isUnclear", () => {
  it.each([
    [{ kind: "offline" }, true],
    [{ kind: "terminal", status: 504 }, true],
    [new TypeError("no typed failure"), true],
    // The session ended: the server refused the request itself.
    [{ kind: "revoked" }, false],
    [{ kind: "terminal", status: 429 }, false],
    [{ kind: "invalid", status: 400 }, false],
  ])("of %o is %s", (failure, expected) => {
    expect(isUnclear(failure)).toBe(expected)
  })
})
