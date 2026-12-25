import { screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  archive,
  choose,
  deployment,
  digestOf,
  MIB,
  OPERATION,
  renderUpload,
  upload,
} from "@/test/export-fixtures"
import { failing } from "@/test/library-fixtures"
import { renderSocial } from "@/test/social-fixtures"

const imported = () =>
  screen.findByRole("heading", { level: 1, name: "Import of a data export" })
const alert = () => screen.findByRole("alert")

describe("the import of a data export", () => {
  it.each([[[]], [["social_exports.threads"]]])(
    "is not offered with the capabilities %j",
    async (names) => {
      renderSocial("instagram", {
        "GET /v1/capabilities": () => deployment("instagram", names),
      })
      await screen.findByRole("list", { name: "Posts" })
      expect(screen.queryByRole("form")).toBeNull()
    }
  )

  it("sends the file in chunks and opens the operation", async () => {
    const { sent, keys } = renderUpload()
    const file = archive(17 * MIB)
    const sha256 = await digestOf(file)
    await choose(file)

    expect(await imported()).toBeInTheDocument()
    expect(window.location.pathname).toBe(`/operations/${OPERATION}`)
    expect(
      screen.getByRole("link", { name: "Data exports of Instagram" })
    ).toHaveAttribute("href", "/social/instagram")
    expect(keys()).toEqual([`instagram:${sha256}`])
    expect(sent(upload.prepare)[0].body).toEqual({
      byte_size: 17 * MIB,
      sha256,
    })
    expect(sent(upload.open)[0].body).toEqual({
      declared_size_bytes: 17 * MIB,
      media_type: "application/zip",
      digest: { algorithm: "sha256", hex: sha256 },
      chunk_size_bytes: 8 * MIB,
    })
    expect(
      [0, 1, 2].map((index) => sent(upload.chunk(index))[0].bytes?.length)
    ).toEqual([8 * MIB, 8 * MIB, MIB])
  })

  it.each([
    [archive(0), /is empty/],
    [archive(100, "%PDF-1.7"), /not a ZIP file/],
  ])("refuses a file that cannot be an export: %#", async (file, text) => {
    const { sent } = renderUpload()
    await choose(file)
    expect(await alert()).toHaveTextContent(text)
    expect(sent(upload.prepare)).toEqual([])
  })

  it("says what to export when the file is too large", async () => {
    const { sent } = renderUpload({
      [upload.prepare]: failing({
        kind: "terminal",
        status: 413,
        code: "platform.social_export.too_large",
      }),
    })
    await choose(archive(100))
    expect(await alert()).toHaveTextContent(
      /only your saved posts.*format JSON/i
    )
    const huge = archive(100)
    Object.defineProperty(huge, "size", { value: 536_870_913 })
    await choose(huge)
    expect(await alert()).toHaveTextContent(/only your saved posts/i)
    expect(sent(upload.prepare)).toHaveLength(1)
  })
})

describe("the end of the upload", () => {
  it.each([
    [{ kind: "terminal", status: 502 }, /not known whether/i],
    [{ kind: "offline" }, /not known whether/i],
    [{ kind: "invalid", status: 400 }, /refused this export/i],
    [{ kind: "forbidden", status: 403 }, /could not be sent/i],
  ])("explains %j", async (failure, text) => {
    renderUpload({ [upload.finalize]: failing(failure) })
    await choose(archive(100))
    expect(await alert()).toHaveTextContent(text)
  })

  it("follows the operation while the delivery goes on", async () => {
    renderUpload({
      [upload.finalize]: failing({
        kind: "terminal",
        status: 503,
        code: "platform.social_export.finalize_running",
      }),
    })
    await choose(archive(100))
    expect(await imported()).toBeInTheDocument()
  })

  it("does not take other bytes for an import", async () => {
    renderUpload({
      [upload.finalize]: () => ({ outcome: "digest_mismatch" }),
    })
    await choose(archive(100))
    expect(await alert()).toHaveTextContent(/did not arrive as it is/i)
  })

  it.each([
    [upload.prepare, "platform.social_export.storage_full", /no room/i],
    [upload.prepare, "edge.upstream_unavailable", /takes no exports now/i],
  ])("explains a 503 of %s: %s", async (...[route, code, text]) => {
    renderUpload({
      [route]: failing({ kind: "terminal", status: 503, code }),
    })
    await choose(archive(100))
    expect(await alert()).toHaveTextContent(text)
  })
})
