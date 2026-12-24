import { describe, expect, it } from "vitest"
import { createUnsavedText } from "./unsaved"

const ended = () => {
  const unsaved = createUnsavedText()
  unsaved.hold("note", "text")
  unsaved.keep("user-1")
  // The page goes away after the end of the session.
  unsaved.close("note")
  return unsaved
}

describe("the unsaved text of a tab", () => {
  it("stays for the user whose session ended, over two ends too", () => {
    const unsaved = ended()
    unsaved.claim("user-1")
    unsaved.hold("other note", "more")
    unsaved.keep("user-1")
    unsaved.claim("user-1")

    expect(unsaved.read("note")).toBe("text")
    expect(unsaved.read("other note")).toBe("more")
  })

  it.each([["user-2"], [null]])("is not there for %s", (user) => {
    const unsaved = ended()
    unsaved.claim(user)
    unsaved.claim("user-1")

    expect(unsaved.read("note")).toBeUndefined()
  })

  it("is not kept when nobody knows whose it is", () => {
    const unsaved = createUnsavedText()
    unsaved.hold("note", "text")
    unsaved.keep(null)
    unsaved.claim(null)

    expect(unsaved.read("note")).toBeUndefined()
  })

  it("goes with a sign-out, also when no editor took it back yet", () => {
    const unsaved = ended()
    unsaved.claim("user-1")
    unsaved.clear()
    unsaved.claim("user-1")

    expect(unsaved.read("note")).toBeUndefined()
  })

  it("goes when the editor saved it or closed", () => {
    const unsaved = createUnsavedText()
    unsaved.hold("saved", "text")
    unsaved.settle("saved")
    unsaved.hold("closed", "text")
    unsaved.close("closed")
    unsaved.keep("user-1")

    expect(unsaved.read("saved")).toBeUndefined()
    expect(unsaved.read("closed")).toBeUndefined()
  })
})
