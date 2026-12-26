import AxeBuilder from "@axe-core/playwright"
import { holdSession, mockUrl } from "./session"
import { expect, test } from "./test"

test.beforeEach(async ({ request }) => {
  await request.post(`${mockUrl}/__mock/reset`)
})

test("route changes and disclosures keep visible logical focus", async ({
  page,
}) => {
  await holdSession(page.context(), "owner-credential")
  await page.goto("/ops")

  const operationsHeading = page.getByRole("heading", {
    name: /recent operations/i,
  })
  await expect(operationsHeading).toBeFocused()

  await page.keyboard.press("Tab")
  const operations = page.getByRole("button", { name: "Operations" })
  await operations.focus()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("menuitem", { name: "Operations" })).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("menu")).toHaveCount(0)
  await expect(operations).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("menuitem", { name: "Operations" })).toBeFocused()
  await page.keyboard.press("ArrowDown")
  await expect(page.getByRole("menuitem", { name: "Schedules" })).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(
    page.getByRole("heading", { name: /schedule status/i })
  ).toBeFocused()

  const dark = page.getByRole("button", { name: "Dark" })
  await dark.focus()
  await page.keyboard.press("Space")
  await expect(dark).toHaveAttribute("aria-pressed", "true")

  const account = page.getByRole("button", { name: "Account" })
  await account.focus()
  await page.keyboard.press("Enter")
  // The next key counts only once the entry has the focus.
  await expect(page.getByRole("menuitem", { name: /sign out/i })).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("alertdialog")).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("alertdialog")).toHaveCount(0)
  await expect(account).toBeFocused()
})

test("skip link reaches the main landmark", async ({ page }) => {
  await holdSession(page.context(), "owner-credential")
  await page.goto("/ops")
  await expect(
    page.getByRole("heading", { name: /recent operations/i })
  ).toBeFocused()
  // Route entry focuses its heading. Start this separate keyboard-entry
  // check at the document beginning, after that intentional focus settles.
  await page.locator("body").evaluate((body) => {
    body.tabIndex = -1
    body.focus()
    body.removeAttribute("tabindex")
  })
  await expect(page.locator("body")).toBeFocused()
  await page.keyboard.press("Tab")
  const skip = page.getByRole("link", { name: /skip to content/i })
  await expect(skip).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("main")).toBeFocused()
})

for (const theme of ["light", "dark"] as const)
  test(`the sources are in one menu on a narrow ${theme} page`, async ({
    page,
  }) => {
    await holdSession(page.context(), "owner-credential")
    await page.addInitScript(
      (value) => localStorage.setItem("theme", value),
      theme
    )
    await page.setViewportSize({ width: 390, height: 800 })
    await page.goto("/ask")
    const navigation = page.getByRole("navigation", { name: "Primary" })
    // Two rows, where there were six.
    expect((await navigation.boundingBox())?.height).toBeLessThanOrEqual(72)

    await page.getByRole("button", { name: "Sources" }).click()
    const feeds = page.getByRole("menuitem", { name: "Feeds" })
    await expect(feeds).toHaveAttribute("href", "/feeds")
    await expect(page.getByRole("menu")).toHaveCSS("opacity", "1")
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze()
    expect(violations.map(({ id }) => id)).toEqual([])
    await feeds.click()
    await expect(
      page.getByRole("heading", { level: 1, name: "Feeds" })
    ).toBeFocused()
    await expect(page.getByRole("menu")).toHaveCount(0)
  })
