import AxeBuilder from "@axe-core/playwright"
import type { Page } from "@playwright/test"
import { holdSession, mockUrl } from "./session"
import { expect, test } from "./test"

test.beforeEach(async ({ context, page, request }) => {
  await request.post(`${mockUrl}/__mock/reset`)
  await holdSession(context, "owner-credential")
  await page.setViewportSize({ width: 320, height: 800 })
})

async function isSound(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id }) => id)).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  )
}

test("a channel is added and switched off by the keyboard", async ({
  page,
}) => {
  await page.goto("/digests")
  await expect(
    page.getByText("Telegram knows no public channel with this name")
  ).toBeVisible()
  await page.getByLabel("Public channel").focus()
  await page.keyboard.type("t.me/Winter_Beds")
  await page.keyboard.press("Enter")
  await expect(
    page.getByText("Waiting until @winter_beds is on.")
  ).toBeVisible()
  await expect(
    page.getByText("@winter_beds is on.", { exact: true })
  ).toBeVisible({ timeout: 10_000 })

  const off = page.getByRole("button", { name: "Switch off @winter_beds" })
  await off.focus()
  await page.keyboard.press("Enter")
  await expect(
    page.getByText("@winter_beds is off.", { exact: true })
  ).toBeVisible({ timeout: 10_000 })
  // The list came again, and the control that was pressed keeps the focus.
  await expect(
    page.getByRole("button", { name: "Switch on @winter_beds" })
  ).toBeFocused()
  await isSound(page)
})

test("a digest is made and read by the keyboard", async ({ page }) => {
  await page.goto("/digests")
  await page.getByLabel("Language of the digest").focus()
  await page.keyboard.press("Tab")
  await expect(
    page.getByRole("button", { name: "Make a digest" })
  ).toBeFocused()
  await page.keyboard.press("Enter")

  const read = page.getByRole("link", { name: "Read the digest" })
  await expect(read).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText(/did not fit the recap context/)).toBeVisible()
  await read.focus()
  await page.keyboard.press("Enter")

  await expect(
    page.getByRole("heading", { level: 1, name: "Заморозки закрывают сезон" })
  ).toBeFocused()
  await expect(page.getByText(/<b>советует<\/b>/)).toBeVisible()
  await expect(
    page.getByText("Some channels could not be read completely.")
  ).toBeVisible()
  await expect(
    page.getByText("1 more post, whose source is not known any more")
  ).toBeVisible()
  await isSound(page)
})

test("the digests go on page by page", async ({ page }) => {
  await page.goto("/digests")
  await expect(page.getByText(/^The next one comes/)).toBeVisible()
  await page.getByRole("button", { name: "Load more" }).click()
  await expect(
    page.getByText("Failed: the model did not answer in time")
  ).toBeVisible()
  await expect(page.getByRole("button", { name: "Load more" })).toHaveCount(0)
  await isSound(page)
})
