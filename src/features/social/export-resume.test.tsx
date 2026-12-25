import { fireEvent, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  archive,
  choose,
  digestOf,
  MIB,
  OPERATION,
  renderUpload,
  send,
  upload,
} from "@/test/export-fixtures"
import { failing } from "@/test/library-fixtures"

const ended = (code: string) =>
  failing({ kind: "terminal", status: 409, code, retryable: false })
const imported = () =>
  screen.findByRole("heading", { level: 1, name: "Import of a data export" })
const alert = () => screen.findByRole("alert")

describe("an import that is interrupted", () => {
  it("goes on with the same key after the page was closed", async () => {
    const { stored, sent, keys } = renderUpload()
    stored.add(0)
    const file = archive(9 * MIB)
    await choose(file)
    await imported()
    expect(keys()).toEqual([`instagram:${await digestOf(file)}`])
    expect(sent(upload.chunk(0))).toEqual([])
    expect(sent(upload.chunk(1))).toHaveLength(1)
  })

  it("asks for the status after a 502 and goes on by itself", async () => {
    let refused = false
    const { calls, sent } = renderUpload({
      [upload.chunk(1)]: () => {
        if (refused) return {}
        refused = true
        throw { kind: "terminal", status: 502 }
      },
    })
    await choose(archive(9 * MIB))
    await imported()
    expect(sent(upload.chunk(0))).toHaveLength(1)
    const order = calls
      .map(({ method, path }) => `${method ?? "GET"} ${path}`)
      .filter((route) => [upload.chunk(1), upload.status].includes(route))
    expect(order).toEqual([
      upload.status,
      upload.chunk(1),
      upload.status,
      upload.chunk(1),
    ])
  })

  it("gives up after some failures and keeps what arrived", async () => {
    let isDown = true
    const { sent, keys } = renderUpload({
      [upload.chunk(1)]: () => {
        if (isDown) throw { kind: "terminal", status: 502 }
        return {}
      },
    })
    await choose(archive(9 * MIB))
    expect(await alert()).toHaveTextContent(/what arrived stays/i)
    expect(sent(upload.chunk(1))).toHaveLength(3)
    isDown = false
    send()
    await imported()
    expect(sent(upload.chunk(0))).toHaveLength(1)
    expect(new Set(keys()).size).toBe(1)
  })

  it("can be stopped, and the same file goes on", async () => {
    let answer = (): unknown => new Promise(() => {})
    const { sent } = renderUpload({ [upload.chunk(1)]: () => answer() })
    await choose(archive(9 * MIB))
    expect(await screen.findByText("8.0 of 9.0 MiB sent")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Stop sending" }))
    expect(screen.getByText(/you stopped it/i)).toHaveFocus()
    expect(sent(upload.finalize)).toEqual([])

    answer = () => ({})
    send()
    await imported()
    expect(sent(upload.chunk(0))).toHaveLength(1)
  })
})

describe("an import that has ended", () => {
  it.each([
    ["platform.social_export.ended", /has already ended/],
    ["platform.social_export.cancelled", /was cancelled/],
  ])("offers a new one with another key after %s", async (code, text) => {
    let old = 2
    const { keys } = renderUpload({
      [upload.open]: () => {
        old -= 1
        if (old >= 0) ended(code)()
        return {
          resumption_token: "rst_0v8k4a2j9pm1d7n5tp3es6ua",
          chunk_size_bytes: 8 * MIB,
          expires_at: "2026-12-26T00:00:00Z",
        }
      },
    })
    const file = archive(100)
    await choose(file)
    expect(await alert()).toHaveTextContent(text)
    expect(
      screen.getByRole("link", { name: "Open the old import" })
    ).toHaveAttribute("href", `/operations/${OPERATION}?provider=instagram`)
    expect(keys()).toHaveLength(1)

    for (const count of [2, 3]) {
      fireEvent.click(
        await screen.findByRole("button", { name: "Import it again" })
      )
      if (count === 2) await alert()
    }
    await imported()
    const first = `instagram:${await digestOf(file)}`
    expect(keys()).toEqual([first, `${first}:2`, `${first}:3`])
  })
})
