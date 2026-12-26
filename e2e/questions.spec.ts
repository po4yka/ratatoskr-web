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

test("a question is asked, answered and deleted by the keyboard", async ({
  page,
}) => {
  await page.goto("/ask")
  await page.getByLabel("Your question", { exact: true }).focus()
  await page.keyboard.type("Why do clay beds wake up late?")
  await page.keyboard.press("Tab")
  await page.keyboard.press("Space")
  await expect(page.getByRole("checkbox", { name: "Articles" })).toBeChecked()
  await isSound(page)
  await page.getByRole("button", { name: "Ask the library" }).focus()
  await page.keyboard.press("Enter")

  await expect(
    page.getByRole("heading", { name: "Why do clay beds wake up late?" })
  ).toBeFocused()
  // The answer comes without a reload.
  const statements = page.getByRole("list", { name: "Statements" })
  await expect(statements).toBeVisible({ timeout: 10_000 })

  const text = statements.getByText(/Clay keeps the cold/)
  await expect(text).toBeHidden()
  await statements.getByText("Text of the passage").first().focus()
  await page.keyboard.press("Enter")
  await expect(text).toBeVisible()
  // The names of sites in an answer are text.
  await expect(page.locator("a[href*='example.org']")).toHaveCount(0)
  await isSound(page)

  await page.getByRole("button", { name: "Delete the question…" }).focus()
  await page.keyboard.press("Enter")
  await expect(
    page.getByRole("button", { name: "Keep the question" })
  ).toBeFocused()
  await isSound(page)
  await page.getByRole("button", { name: "Delete the question" }).press("Enter")
  await expect(
    page.getByRole("heading", { level: 1, name: "Ask your library" })
  ).toBeFocused()
  await expect(
    page.getByRole("link", { name: "Why do clay beds wake up late?" })
  ).toHaveCount(0)
})

test("a passage leads to its document in the reader", async ({ page }) => {
  await page.goto("/ask/018f0000-0000-7000-8000-00000000a101")
  await page
    .getByRole("link", { name: "Open the document" })
    .first()
    .press("Enter")
  await expect(page).toHaveURL(
    /\/documents\/018f0000-0000-7000-8000-00000000f001$/
  )
})
