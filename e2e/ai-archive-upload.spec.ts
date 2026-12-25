import AxeBuilder from "@axe-core/playwright"
import { holdSession, mockUrl } from "./session"
import { expect, test } from "./test"

const MIB = 1024 * 1024

/** Its bytes differ, so a chunk in the wrong place changes the digest. */
function archive(size: number) {
  const buffer = Buffer.alloc(size)
  for (let at = 0; at < size; at += 1) buffer[at] = (at * 31 + (at >> 16)) % 251
  buffer.write("PK\u0003\u0004")
  return { name: "export.zip", mimeType: "application/zip", buffer }
}

test.beforeEach(async ({ context, request }) => {
  await request.post(`${mockUrl}/__mock/reset`)
  await holdSession(context, "owner-credential")
})

for (const [provider, name] of [
  ["chatgpt", "ChatGPT"],
  ["claude", "Claude"],
])
  test(`an export of ${name} is sent by the keyboard on a small screen`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 })
    await page.goto(`/archives/${provider}/imports`)
    const pieces: string[] = []
    page.on("request", (request) => {
      if (request.method() === "PUT") pieces.push(request.url().slice(-2))
    })
    let refused = false
    await page.route("**/chunks/1", (route) => {
      if (refused) return route.continue()
      refused = true
      return route.fulfill({
        status: 429,
        headers: { "Retry-After": "6" },
        json: { code: "platform.limit.rate_exceeded", retryable: true },
      })
    })
    const file = page.getByLabel("ZIP file of the export")
    await file.setInputFiles(archive(17 * MIB))
    await file.focus()
    await page.keyboard.press("Tab")
    await expect(
      page.getByRole("button", { name: "Import the export" })
    ).toBeFocused()
    await page.keyboard.press("Enter")

    await expect(page.getByText(/goes on by itself in 6 seconds/)).toBeVisible()
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id }) => id)).toEqual([])
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(320)

    await expect(page.getByText("The import has ended.")).toBeVisible({
      timeout: 15_000,
    })
    expect(pieces).toEqual(["/0", "/1", "/1"])
    await page.getByRole("link", { name: `Imports of ${name}` }).click()
    await expect(page).toHaveURL(new RegExp(`/archives/${provider}/imports$`))
  })
