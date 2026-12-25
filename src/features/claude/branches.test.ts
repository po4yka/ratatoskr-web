import { describe, expect, it } from "vitest"
import { messages } from "@/test/claude-fixtures"
import { pathOf } from "./branches"

const [question] = messages.items
const message = (id: string, parent: string | null) => ({
  ...question,
  message_id: id,
  parent_message_id: parent,
})
const ids = (path: ReturnType<typeof pathOf>) =>
  path.map((step) => step.message.message_id)
const none = new Map<string, string>()

describe("the path through a conversation", () => {
  const tree = [
    message("q", null),
    message("a1", "q"),
    message("a2", "q"),
    message("b1", "a1"),
    message("b2", "a2"),
  ]

  it("follows the newest alternative and never mixes two", () => {
    expect(ids(pathOf(tree, none))).toEqual(["q", "a2", "b2"])
  })

  it("follows the choice of the reader", () => {
    expect(ids(pathOf(tree, new Map([["q", "a1"]])))).toEqual(["q", "a1", "b1"])
  })

  it("names the alternatives of a step", () => {
    const [first, second] = pathOf(tree, none)
    expect(first.alternatives).toEqual(["q"])
    expect(second.alternatives).toEqual(["a1", "a2"])
  })

  it("keeps an export without any parent in one line", () => {
    const line = [message("x", null), message("y", null), message("z", null)]
    const path = pathOf(line, none)
    expect(ids(path)).toEqual(["x", "y", "z"])
    expect(path.every((step) => step.alternatives.length === 1)).toBe(true)
  })

  it("offers a second start when a message lost its parent", () => {
    const [start] = pathOf([...tree, message("lost", null)], none)
    expect(start.alternatives).toEqual(["q", "lost"])
  })

  it("starts at a message whose parent is not loaded yet", () => {
    expect(
      ids(pathOf([message("b", "later"), message("c", "b")], none))
    ).toEqual(["b", "c"])
  })

  it("ends when messages name each other", () => {
    const loop = [message("q", null), message("x", "y"), message("y", "x")]
    expect(ids(pathOf(loop, none))).toEqual(["q"])
  })
})
