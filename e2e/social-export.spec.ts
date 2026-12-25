import { appendFile, writeFile } from "node:fs/promises"
import AxeBuilder from "@axe-core/playwright"
import { holdSession, mockUrl } from "./session"
import { expect, test } from "./test"

const MIB = 1024 * 1024
const LABEL = "ZIP file of the export"

test.beforeEach(async ({ context, page, request }) => {
  await request.post(`${mockUrl}/__mock/reset`)
  await holdSession(context, "owner-credential")
  await page.goto("/social/instagram")
})

/** Its bytes differ, so a chunk in the wrong place changes the digest. */
function archive(size: number) {
  const buffer = Buffer.alloc(size)
  for (let at = 0; at < size; at += 1) buffer[at] = (at * 31 + (at >> 16)) % 251
  buffer.write("PK\u0003\u0004")
  return { name: "export.zip", mimeType: "application/zip", buffer }
}

test("an export goes on after the page was closed", async ({ page }) => {
  // The second chunk gets no answer, so the page closes in the middle.
  await page.route("**/chunks/1", () => {})
  await page.getByLabel(LABEL).setInputFiles(archive(17 * MIB))
  const send = page.getByRole("button", { name: "Import the export" })
  await send.press("Enter")
  await expect(page.getByText("8.0 of 17.0 MiB sent")).toBeVisible()

  await page.reload()
  await page.unroute("**/chunks/1")
  const again: string[] = []
  page.on("request", (request) => {
    if (request.method() === "PUT") again.push(request.url().slice(-1))
  })
  await page.getByLabel(LABEL).setInputFiles(archive(17 * MIB))
  await send.press("Enter")
  await expect(
    page.getByRole("heading", { level: 1, name: "Import of a data export" })
  ).toBeVisible()
  await expect(page.getByText("The import has ended.")).toBeVisible()
  expect(again).toEqual(["1", "2"])

  await page.getByRole("link", { name: "Data exports of Instagram" }).click()
  await expect(page).toHaveURL(/\/social\/instagram$/)
})

test("a file that changes on the device starts no import", async ({
  page,
}, testInfo) => {
  const path = testInfo.outputPath("export.zip")
  await writeFile(path, archive(9 * MIB).buffer)
  const ends: string[] = []
  page.on("request", (request) => {
    if (request.url().endsWith("/finalize")) ends.push(request.url())
  })
  // The digest is ready and the first chunk arrives after the change.
  await page.route("**/chunks/0", async (route) => {
    await appendFile(path, "more")
    await route.continue()
  })
  await page.getByLabel(LABEL).setInputFiles(path)
  await page.getByRole("button", { name: "Import the export" }).press("Enter")
  await expect(page.getByRole("alert")).toContainText("could not be read")
  expect(ends).toEqual([])
})

test("a 502 in the middle does not lose the import", async ({ page }) => {
  let refused = false
  await page.route("**/chunks/1", (route) => {
    if (refused) return route.continue()
    refused = true
    return route.fulfill({ status: 502, json: {} })
  })
  await page.getByLabel(LABEL).setInputFiles(archive(9 * MIB))
  await page.getByRole("button", { name: "Import the export" }).click()
  await expect(page.getByText("The import has ended.")).toBeVisible()
  expect(refused).toBe(true)
})

test("an import that has ended starts anew by the keyboard", async ({
  page,
}) => {
  let isOld = true
  await page.route("**/uploads", (route) =>
    isOld
      ? route.fulfill({
          status: 409,
          json: {
            code: "platform.social_export.ended",
            message: "The import has ended.",
            retryable: false,
          },
        })
      : route.continue()
  )
  await page.getByLabel(LABEL).setInputFiles(archive(MIB))
  await page.getByRole("button", { name: "Import the export" }).press("Enter")
  await expect(page.getByRole("alert")).toContainText("has already ended")
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id }) => id)).toEqual([])

  isOld = false
  await page.getByRole("button", { name: "Import it again" }).press("Enter")
  await expect(page.getByText("The import has ended.")).toBeVisible()
})
