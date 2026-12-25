import { fireEvent, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  chooseFor,
  OPERATION,
  PROVIDERS,
  renderArchive,
  taking,
  uploadOf,
} from "@/test/ai-upload-fixtures"
import { archive, digestOf, MIB } from "@/test/export-fixtures"
import { failing } from "@/test/library-fixtures"

const form = (name: string) =>
  screen.findByRole("form", { name: `Import an export of ${name}` })
const alert = () => screen.findByRole("alert")
const none = () => ({ items: [], next_cursor: null })

describe.each(PROVIDERS)("the upload of an archive: %s", (provider, name) => {
  const upload = uploadOf(provider)
  const other = provider === "claude" ? "chatgpt" : "claude"

  it("is there only with the capability of this provider", async () => {
    renderArchive(provider, {
      answers: {
        "GET /v1/capabilities": taking(provider, [`ai_archives.${other}`]),
      },
    })
    expect(await screen.findByRole("list", { name: "Imports" })).toBeVisible()
    expect(screen.queryByRole("form")).toBeNull()
    expect(screen.getByText(/the export agent on your computer/i)).toBeVisible()
  })

  it("says before the upload what happens with the archive", async () => {
    renderArchive(provider)
    const text = (await form(name)).textContent
    expect(text).toMatch(/more than a minute/i)
    expect(text).toMatch(/choose the same file again within a day/i)
    expect(text).toMatch(/reads it again/i)
    expect(text).toMatch(/texts of your conversations.*remote model/i)
    expect(text).toMatch(/reasoning of the model.*tools.*not sent/i)
    expect(text).toMatch(/limit of its own.*weeks/i)
  })

  it("sends pieces of 16 MiB and opens the operation", async () => {
    const { sent } = renderArchive(provider)
    const file = archive(17 * MIB)
    const sha256 = await digestOf(file)
    await chooseFor(name, file)
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Import of an AI archive",
      })
    ).toBeInTheDocument()
    expect(window.location.pathname).toBe(`/operations/${OPERATION}`)
    expect(
      screen.getByRole("link", { name: `Imports of ${name}` })
    ).toHaveAttribute("href", `/archives/${provider}/imports`)
    const [prepared] = sent(upload.prepare)
    expect(prepared.headers).toMatchObject({
      "Idempotency-Key": `${provider}:${sha256}`,
    })
    expect(prepared.body).toEqual({ byte_size: 17 * MIB, sha256 })
    expect(sent(upload.open)[0].body).toMatchObject({
      chunk_size_bytes: 16 * MIB,
    })
    expect(
      [0, 1].map((index) => sent(upload.chunk(index))[0].bytes?.length)
    ).toEqual([16 * MIB, MIB])
  })

  it("sends only what is missing of a file that is chosen again", async () => {
    const { stored, sent } = renderArchive(provider)
    stored.push(0)
    await chooseFor(name, archive(17 * MIB))
    await screen.findByRole("heading", { name: "Import of an AI archive" })
    expect(sent(upload.chunk(0))).toEqual([])
    expect(sent(upload.chunk(1))).toHaveLength(1)
  })
})

describe.each(PROVIDERS)("an upload that fails: %s", (provider, name) => {
  const upload = uploadOf(provider)

  it.each([
    [409, "platform.ai_archive.ended", /has already ended/i],
    [409, "platform.ai_archive.cancelled", /was cancelled/i],
    [409, "platform.request.idempotency_conflict", /another app/i],
  ])("needs another key after %i %s", async (...[status, code, text]) => {
    const { sent } = renderArchive(provider, {
      answers: {
        [upload.prepare]: failing({ kind: "terminal", status, code }),
      },
    })
    const file = archive(100)
    await chooseFor(name, file)
    expect(await alert()).toHaveTextContent(text)
    fireEvent.click(screen.getByRole("button", { name: "Import it again" }))
    await alert()
    const key = `${provider}:${await digestOf(file)}`
    expect(
      sent(upload.prepare).map(({ headers }) => headers?.["Idempotency-Key"])
    ).toEqual([key, `${key}:2`])
  })

  it.each([
    [413, "platform.request.payload_too_large", /too large for this server/i],
    [503, "platform.ai_archive.storage_full", /no room/i],
    [404, "platform.request.not_found", /takes no exports now/i],
  ])("explains %i %s", async (...[status, code, text]) => {
    renderArchive(provider, {
      answers: {
        [upload.prepare]: failing({ kind: "terminal", status, code }),
      },
    })
    await chooseFor(name, archive(100))
    expect(await alert()).toHaveTextContent(text)
  })

  it("does not read a file above 10 GiB", async () => {
    const { sent } = renderArchive(provider)
    const huge = archive(100)
    Object.defineProperty(huge, "size", { value: 10_737_418_241 })
    await chooseFor(name, huge)
    expect(await alert()).toHaveTextContent(/too large/i)
    expect(sent(upload.prepare)).toEqual([])
  })

  it("follows the operation while the delivery goes on", async () => {
    renderArchive(provider, {
      answers: {
        [upload.finalize]: failing({
          kind: "terminal",
          status: 503,
          code: "platform.ai_archive.finalize_running",
        }),
      },
    })
    await chooseFor(name, archive(100))
    expect(
      await screen.findByRole("heading", { name: "Import of an AI archive" })
    ).toBeInTheDocument()
  })

  it("leads from an empty archive to the upload first", async () => {
    renderArchive(provider, {
      path: "",
      answers: { [`GET /v1/${provider}/conversations`]: none },
    })
    const text = (await screen.findByText(/has no conversation yet/i))
      .textContent
    expect(text).toMatch(/imports.*export agent/i)
  })
})

it("tells that Claude can send several files", async () => {
  renderArchive("claude")
  expect(await form("Claude")).toHaveTextContent(/send each one/i)
})
