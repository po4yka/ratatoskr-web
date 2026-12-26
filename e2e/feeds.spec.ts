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

test("a feed is added, paused and ended by the keyboard", async ({ page }) => {
  await page.goto("/feeds")
  await page.getByLabel("Address of a feed or a site").focus()
  await page.keyboard.type("example.net/feed.xml?key=not-for-a-page")
  await page.keyboard.press("Enter")
  await expect(page.getByText(/^You follow example\.net now/)).toBeVisible()
  // The first read ends without a reload.
  await expect(
    page.getByRole("list", { name: "Feeds" }).getByRole("link").first()
  ).toHaveText("All articles", { timeout: 10_000 })
  await isSound(page)

  await page.getByRole("link", { name: "Open the feed" }).focus()
  await page.keyboard.press("Enter")
  await expect(
    page.getByRole("heading", { level: 1, name: "All articles" })
  ).toBeFocused()
  expect(page.url()).not.toContain("not-for-a-page")

  const pause = page.getByRole("button", { name: "Pause the feed" })
  await pause.focus()
  await page.keyboard.press("Enter")
  await expect(page.getByText("Paused by you.")).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Read the feed again" })
  ).toBeFocused()

  const end = page.getByRole("button", { name: "End the subscription…" })
  await end.focus()
  await page.keyboard.press("Enter")
  await expect(
    page.getByRole("button", { name: "Keep the subscription" })
  ).toBeFocused()
  await isSound(page)
  await page.keyboard.press("Escape")
  await expect(end).toBeFocused()
  await page.keyboard.press("Enter")
  await page.keyboard.press("Tab")
  await page.keyboard.press("Enter")
  await expect(
    page.getByRole("heading", { level: 1, name: "Feeds" })
  ).toBeFocused()
  await expect(page.getByRole("link", { name: "All articles" })).toHaveCount(0)
})

test("one of several feeds is chosen by the keyboard", async ({ page }) => {
  await page.goto("/feeds/018f0000-0000-7000-8000-00000000e002")
  await page.getByRole("radio", { name: /All articles/ }).focus()
  await page.keyboard.press("ArrowDown")
  await expect(page.getByRole("radio", { name: /Comments/ })).toBeChecked()
  await page.keyboard.press("Enter")
  await expect(page.getByText("Waiting for the first read.")).toBeVisible()
  await expect(
    page.locator("main div[tabindex='-1']", {
      hasText: "Waiting for the first read.",
    })
  ).toBeFocused()
  await expect(page.getByText("Frost in the beds")).toBeVisible()
  await isSound(page)
})

test("an entry is saved by the keyboard", async ({ page }) => {
  await page.goto("/feeds/018f0000-0000-7000-8000-00000000e001")
  await page
    .getByRole("button", { name: "Save this entry: Frost in the beds" })
    .focus()
  await page.keyboard.press("Enter")
  await expect(page.getByText("Being saved")).toBeFocused()
  await page.getByRole("button", { name: "Load more" }).click()
  await expect(page.getByText("Leaves of the last year")).toBeVisible()
  await isSound(page)
  await page
    .getByLabel("Which entries")
    .selectOption({ label: "Older entries" })
  await expect(page.getByText("Frost in the beds")).toHaveCount(0)
})

for (const theme of ["light", "dark"] as const)
  test(`an OPML file is imported by the keyboard in ${theme}`, async ({
    page,
  }) => {
    await page.addInitScript(
      (value) => localStorage.setItem("theme", value),
      theme
    )
    await page.goto("/feeds")
    const file = page.getByLabel("OPML file")
    const send = page.getByRole("button", { name: "Import the feeds" })
    const opml = (body: string) => ({
      name: "feeds.opml",
      mimeType: "text/x-opml",
      buffer: Buffer.from(body),
    })

    await file.setInputFiles(opml("<opml><body>"))
    await send.focus()
    await page.keyboard.press("Enter")
    await expect(page.getByRole("alert")).toContainText("no complete OPML file")
    await expect(file).toHaveValue(/feeds\.opml$/)
    await isSound(page)

    await file.setInputFiles(
      opml(`<opml version="2.0"><body><outline text="Beds">
        <outline text="New" xmlUrl="https://example.net/a.xml"/>
        <outline text="Known" xmlUrl="https://example.org/feed.xml"/>
        <outline text="Other" xmlUrl="ftp://example.net/b.xml"/>
      </outline></body></opml>`)
    )
    await send.focus()
    await page.keyboard.press("Enter")
    const outcome = page.getByText(/^1 feed was added\. 1 feed was there/)
    await expect(outcome).toBeFocused()
    await expect(outcome).toContainText("1 feed has an address")
    await expect(file).toHaveValue("")
    await expect(
      page.getByRole("list", { name: "Feeds" }).getByRole("link")
    ).toHaveCount(5)
    await isSound(page)
  })
