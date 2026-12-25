import { fireEvent, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import {
  archive,
  choose,
  MIB,
  renderUpload,
  upload,
} from "@/test/export-fixtures"
import { InlineWorker } from "@/test/digest-worker"

const alert = () => screen.findByRole("alert")

describe("the digest before the upload", () => {
  it("shows how much is read and can be stopped", async () => {
    const { sent } = renderUpload()
    vi.spyOn(InlineWorker.prototype, "postMessage").mockImplementationOnce(
      function (this: InlineWorker) {
        this.onmessage?.({ data: { read: 9 * MIB } })
      }
    )
    await choose(archive(9 * MIB))
    // All of it is read, and nothing is sent yet.
    expect(await screen.findByText("9.0 of 9.0 MiB read")).toBeInTheDocument()
    expect(
      screen.getByRole("progressbar", { name: "Part of the file that is read" })
    ).toHaveAttribute("value", String(9 * MIB))
    expect(
      screen.getByRole("button", { name: "Reading the file…" })
    ).toBeDisabled()
    fireEvent.click(screen.getByRole("button", { name: "Stop sending" }))
    expect(screen.getByText(/you stopped it/i)).toHaveFocus()
    expect(sent(upload.prepare)).toEqual([])
  })

  it("says so when the page cannot make it", async () => {
    const { sent } = renderUpload()
    vi.spyOn(InlineWorker.prototype, "postMessage").mockImplementationOnce(
      function (this: InlineWorker) {
        this.onerror?.()
      }
    )
    await choose(archive(100))
    expect(await alert()).toHaveTextContent(/load the page again/i)
    expect(sent(upload.prepare)).toEqual([])
  })
})

describe("a file that changes on the device", () => {
  it("during the digest is not sent", async () => {
    const { sent } = renderUpload()
    const file = archive(9 * MIB)
    const slice = file.slice.bind(file)
    vi.spyOn(file, "slice").mockImplementation((start = 0, end) => {
      if (start > 0) throw new DOMException("changed", "NotReadableError")
      return slice(start, end)
    })
    await choose(file)
    expect(await alert()).toHaveTextContent(/could not be read/i)
    expect(sent(upload.prepare)).toEqual([])
  })

  it("after the digest starts no import", async () => {
    const file = archive(9 * MIB)
    const { sent } = renderUpload({
      [upload.chunk(0)]: () => {
        vi.spyOn(file, "slice").mockImplementation(() => {
          throw new DOMException("changed", "NotReadableError")
        })
        return {}
      },
    })
    await choose(file)
    expect(await alert()).toHaveTextContent(/could not be read/i)
    expect(sent(upload.chunk(0))).toHaveLength(1)
    expect(sent(upload.finalize)).toEqual([])
  })
})
