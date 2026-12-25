import { fireEvent, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  archive,
  choose,
  MIB,
  renderUpload,
  send,
  upload,
} from "@/test/export-fixtures"

const limited = (retryAfterSeconds: number) => ({
  kind: "terminal",
  status: 429,
  code: "platform.limit.rate_exceeded",
  retryAfterSeconds,
})
const imported = () =>
  screen.findByRole("heading", { level: 1, name: "Import of a data export" })
/** Fails some times, and then answers. */
const failingTimes = (count: number, failure: object) => {
  let left = count
  return () => {
    left -= 1
    if (left >= 0) throw failure
    return { outcome: "stored" }
  }
}

describe("an upload above the request limit of the user", () => {
  it("sends the same chunk again, more often than a chunk may fail", async () => {
    const { sent } = renderUpload({
      [upload.chunk(1)]: failingTimes(3, limited(1)),
    })
    await choose(archive(9 * MIB))
    await imported()
    expect(sent(upload.chunk(0))).toHaveLength(1)
    expect(sent(upload.chunk(1))).toHaveLength(4)
    // It lost nothing, so it does not ask what arrived.
    expect(sent(upload.status)).toHaveLength(1)
  })

  it.each([
    ["a chunk", upload.chunk(1), 9 * MIB],
    ["the end", upload.finalize, 100],
  ])(
    "says that it waits before %s, and can be stopped",
    async (...[, route, size]) => {
      const { sent } = renderUpload({ [route]: failingTimes(1, limited(40)) })
      await choose(archive(size))
      expect(
        await screen.findByText(/goes on by itself in 40 seconds/i)
      ).toBeInTheDocument()
      fireEvent.click(screen.getByRole("button", { name: "Stop sending" }))
      expect(screen.getByText(/you stopped it/i)).toHaveFocus()
      expect(screen.queryByText(/goes on by itself/i)).toBeNull()

      const before = sent(upload.finalize).length
      send()
      await imported()
      expect(sent(upload.finalize)).toHaveLength(before + 1)
    }
  )
})
