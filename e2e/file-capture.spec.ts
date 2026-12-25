import { holdSession, mockUrl } from "./session"
import { expect, test } from "./test"

const MIB = 1024 * 1024

test.beforeEach(async ({ context, page, request }) => {
  await request.post(`${mockUrl}/__mock/reset`)
  await holdSession(context, "owner-credential")
  await page.goto("/capture")
})

/** A PDF whose bytes differ, so a chunk in the wrong place changes the digest. */
function pdf(size: number) {
  const buffer = Buffer.alloc(size)
  for (let at = 0; at < size; at += 1) buffer[at] = (at * 31 + (at >> 16)) % 251
  buffer.write("%PDF-1.7\n")
  return { name: "paper.pdf", mimeType: "application/pdf", buffer }
}

test("a PDF arrives in chunks and opens its operation", async ({ page }) => {
  await page.getByLabel("PDF file", { exact: true }).setInputFiles(pdf(9 * MIB))
  await page.getByRole("button", { name: "Capture file" }).press("Enter")
  await expect(page).toHaveURL(/\/operations\/018f0000/)
  await expect(page.getByText(/its analysis still runs/i)).toBeVisible()
})

test("a lost chunk is sent again, and a stop leaves no capture", async ({
  page,
}) => {
  // One route for the whole test. Without any route, Playwright ends the
  // interception, and the browser then sends a request that was held.
  let network: "lost" | "silent" | "works" = "lost"
  let hold = () => {}
  const held = new Promise<void>((resolve) => (hold = resolve))
  await page.route("**/chunks/1", async (route) => {
    if (network === "lost") await route.abort()
    else if (network === "silent") hold()
    else await route.continue()
  })
  await page.getByLabel("PDF file", { exact: true }).setInputFiles(pdf(9 * MIB))
  const send = page.getByRole("button", { name: "Capture file" })
  await send.press("Enter")
  await expect(page.getByRole("alert")).toContainText("offline")

  // The next chunk gets no answer, so there is time to stop.
  network = "silent"
  await send.press("Enter")
  await held
  await expect(page.getByText("4.0 of 9.0 MiB sent")).toBeVisible()
  await page.getByRole("button", { name: "Stop sending" }).press("Enter")
  await expect(
    page.getByText("You stopped it. Nothing is captured.")
  ).toBeFocused()

  network = "works"
  const again: string[] = []
  page.on("request", (request) => {
    if (request.method() === "PUT") again.push(request.url().slice(-1))
  })
  await send.press("Enter")
  await expect(page).toHaveURL(/\/operations\/018f0000/)
  expect(again).toEqual(["1", "2"])
})

test("a file that is no PDF is not sent", async ({ page }) => {
  await page.getByLabel("PDF file", { exact: true }).setInputFiles({
    name: "notes.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("PK not a PDF"),
  })
  await page.getByRole("button", { name: "Capture file" }).click()
  await expect(page.getByRole("alert")).toHaveText("This file is not a PDF.")
})
