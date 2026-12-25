import { fireEvent, screen, waitFor } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import { choose, file, FILES, MIB, send, server, TOKEN } from "./file-fixtures"

const once = (failure: object, then: unknown) => {
  let refused = false
  return () => {
    if (refused) return then
    refused = true
    throw failure
  }
}

const keysOf = (opened: readonly GatewayRequest[]) =>
  opened
    .filter(({ path }) => path === FILES)
    .map(({ headers }) => headers?.["Idempotency-Key"])

describe("a file that is sent again or stopped", () => {
  it("goes on after a lost connection with the same key and only the missing chunks", async () => {
    const received: number[] = []
    let lost = false
    const { sent, uploads } = server({
      [`PUT ${FILES}/${TOKEN}/chunks`]: ({ path }) => {
        const index = Number(path.split("/").pop())
        if (index === 1 && !lost) {
          lost = true
          throw { kind: "offline" }
        }
        received.push(index)
        return {}
      },
      [`GET ${FILES}/${TOKEN}/status`]: () => ({
        session_state: "open",
        received_chunks: received,
      }),
    })
    await choose(file(9 * MIB))
    expect(await screen.findByRole("alert")).toHaveTextContent(/offline/i)

    send()
    expect(await screen.findByText("the operation")).toBeInTheDocument()
    const keys = keysOf(sent("POST", "files"))
    expect(keys).toHaveLength(2)
    expect(keys[1]).toBe(keys[0])
    expect(uploads().map(({ path }) => path.split("/").pop())).toEqual([
      "0",
      "1",
      "1",
      "2",
    ])
  })

  it("sends no chunk again when only the answer of the end was lost", async () => {
    let ended = false
    const { sent, uploads } = server({
      [`GET ${FILES}/${TOKEN}/status`]: () => ({
        session_state: ended ? "finalized" : "open",
        received_chunks: [],
      }),
      [`POST ${FILES}/${TOKEN}/finalize`]: once(
        { kind: "terminal", status: 504 },
        { operation_id: "operation-7", status: "accepted" }
      ),
    })
    await choose(file(2000))
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /not known whether the capture started/i
    )
    ended = true
    send()
    expect(await screen.findByText("the operation")).toBeInTheDocument()
    expect(uploads()).toHaveLength(1)
    expect(sent("POST", "finalize")).toHaveLength(2)
  })

  it("starts anew with another key when the bytes did not arrive whole", async () => {
    let mismatch = true
    const { sent } = server({
      [`POST ${FILES}/${TOKEN}/finalize`]: () => {
        if (!mismatch)
          return { operation_id: "operation-7", status: "accepted" }
        mismatch = false
        return { outcome: "digest_mismatch" }
      },
    })
    await choose(file(2000))
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /did not arrive as it is on your device/i
    )
    send()
    expect(await screen.findByText("the operation")).toBeInTheDocument()
    const [first, second] = keysOf(sent("POST", "files"))
    expect(second).not.toBe(first)
  })

  it("stops without a capture", async () => {
    let release = () => {}
    const { sent } = server({
      [`PUT ${FILES}/${TOKEN}/chunks`]: () =>
        new Promise((resolve) => {
          release = () => resolve({})
        }),
    })
    await choose(file(2000))
    await waitFor(() => expect(sent("PUT", "chunks")).toHaveLength(1))
    expect(screen.getByRole("progressbar")).toHaveAccessibleName(/sent/i)
    fireEvent.click(screen.getByRole("button", { name: "Stop sending" }))
    release()
    expect(
      await screen.findByText("You stopped it. Nothing is captured.")
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Capture file" })).toBeEnabled()
    )
    expect(sent("POST", "finalize")).toEqual([])
  })
})
