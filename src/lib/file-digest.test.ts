import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { InlineWorker, stubWorker } from "@/test/digest-worker"
import { sha256Hex } from "./digest"
import { digestFile, UnreadableFile } from "./file-digest"

const MIB = 1024 * 1024

/** Its bytes differ, so a lost or a moved piece changes the digest. */
function fileOf(size: number) {
  const bytes = new Uint8Array(size)
  for (let at = 0; at < size; at += 1) bytes[at] = (at * 31 + (at >> 16)) % 251
  return { bytes, file: new File([bytes], "export.zip") }
}
const digest = (file: File, onRead: (bytes: number) => void = () => {}) =>
  digestFile(file, { signal: new AbortController().signal, onRead })

beforeEach(stubWorker)
afterEach(() => vi.unstubAllGlobals())

describe("the digest of a file", () => {
  it.each([0, 1, 4 * MIB, 9 * MIB + 5])(
    "of %i bytes is their SHA-256",
    async (size) => {
      const { bytes, file } = fileOf(size)
      expect(await digest(file)).toBe(await sha256Hex(bytes))
    }
  )

  it("reads small pieces and says how far it is", async () => {
    const { file } = fileOf(9 * MIB)
    const whole = vi.spyOn(file, "arrayBuffer")
    const slice = vi.spyOn(file, "slice")
    const read: number[] = []
    await digest(file, (bytes) => read.push(bytes))
    expect(whole).not.toHaveBeenCalled()
    for (const [start = 0, end = file.size] of slice.mock.calls)
      expect(end - start).toBeLessThanOrEqual(4 * MIB)
    expect(read).toEqual([4 * MIB, 8 * MIB, 9 * MIB])
  })

  it("ends its worker with a stop", async () => {
    const terminate = vi.spyOn(InlineWorker.prototype, "terminate")
    const stop = new AbortController()
    const read: number[] = []
    const result = digestFile(fileOf(9 * MIB).file, {
      signal: stop.signal,
      onRead(bytes) {
        read.push(bytes)
        stop.abort()
      },
    })
    await expect(result).rejects.toMatchObject({ name: "AbortError" })
    expect(read).toHaveLength(1)
    expect(terminate).toHaveBeenCalled()
  })

  it("starts no worker after a stop", async () => {
    const post = vi.spyOn(InlineWorker.prototype, "postMessage")
    const result = digestFile(fileOf(1).file, {
      signal: AbortSignal.abort(),
      onRead: () => {},
    })
    await expect(result).rejects.toMatchObject({ name: "AbortError" })
    expect(post).not.toHaveBeenCalled()
  })

  it("tells a file that cannot be read from a worker that does not run", async () => {
    const { file } = fileOf(1)
    vi.spyOn(file, "slice").mockImplementation(() => {
      throw new DOMException("changed", "NotReadableError")
    })
    await expect(digest(file)).rejects.toBeInstanceOf(UnreadableFile)

    vi.spyOn(InlineWorker.prototype, "postMessage").mockImplementation(
      function (this: InlineWorker) {
        this.onerror?.()
      }
    )
    const failure = await digest(fileOf(1).file).catch(
      (error: unknown) => error
    )
    expect(failure).toBeInstanceOf(Error)
    expect(failure).not.toBeInstanceOf(UnreadableFile)
  })
})
