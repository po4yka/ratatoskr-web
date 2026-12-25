import { fireEvent, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { choose, file, FILES, MIB, server, TOKEN } from "./file-fixtures"

const refuse = (failure: object) => () => {
  throw failure
}
describe("capture of a PDF file", () => {
  it("is not there without its capability", async () => {
    server({
      "GET /v1/capabilities": () => ({
        capabilities: ["content.submit"],
        services: [],
      }),
    })
    await screen.findByRole("heading", { name: /capture by url/i })
    expect(screen.queryByLabelText("PDF file")).toBeNull()
  })

  it("sends the file in chunks and opens its operation", async () => {
    const { sent, uploads } = server()
    await choose(file(9 * MIB))

    expect(await screen.findByText("the operation")).toBeInTheDocument()
    const [open] = sent("POST", "files")
    expect(open.headers?.["Idempotency-Key"]).toMatch(/^[0-9a-f-]{36}$/)
    expect(open.body).toMatchObject({
      declared_size_bytes: 9 * MIB,
      media_type: "application/pdf",
      digest: {
        algorithm: "sha256",
        hex: expect.stringMatching(/^[0-9a-f]{64}$/),
      },
    })
    expect(uploads().map(({ bytes }) => bytes?.length)).toEqual([
      4 * MIB,
      4 * MIB,
      MIB,
    ])
    expect(sent("POST", "finalize")[0].body).toEqual({
      resumption_token: TOKEN,
    })
  })

  it.each([
    ["an empty file", file(0), "The file is empty."],
    ["a file that is no PDF", file(2000, "PK zip"), "This file is not a PDF."],
    [
      "a file that is too large",
      file(50 * MIB + 1),
      "The file is larger than 50 MiB.",
    ],
  ])("refuses %s before any request", async (...[, chosen, text]) => {
    const { calls } = server()
    await choose(chosen)
    expect(await screen.findByRole("alert")).toHaveTextContent(text)
    expect(calls.filter(({ path }) => path.startsWith(FILES))).toEqual([])
  })

  it("asks for a file when none is chosen", async () => {
    const { calls } = server()
    const field = await screen.findByLabelText("PDF file")
    expect(field).toBeRequired()
    fireEvent.click(screen.getByRole("button", { name: "Capture file" }))
    expect(field).toBeInvalid()
    expect(calls.filter(({ path }) => path.startsWith(FILES))).toEqual([])
  })

  it.each([
    [
      { status: 503, code: "platform.capture.storage_full" },
      /no room for the file now/i,
    ],
    [{ status: 503 }, /does not take files now/i],
    [{ status: 415, code: "platform.capture.unsupported_file" }, /not a PDF/i],
    [{ status: 413 }, /larger than/i],
  ])("says why the server refuses: %o", async (failure, text) => {
    server({ [`POST ${FILES}`]: refuse({ kind: "terminal", ...failure }) })
    await choose(file(2000))
    expect(await screen.findByRole("alert")).toHaveTextContent(text)
  })

  it("does not blame the file when the server refuses the size of a chunk", async () => {
    server({
      [`PUT ${FILES}/${TOKEN}/chunks`]: refuse({
        kind: "terminal",
        status: 413,
      }),
    })
    await choose(file(5 * MIB))
    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent(/does not take pieces of 4 MiB/i)
    expect(alert).not.toHaveTextContent(/larger than/i)
  })
})
