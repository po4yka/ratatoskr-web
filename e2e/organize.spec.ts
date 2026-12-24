import { expect, test } from "@playwright/test"
import { holdSession, mockUrl } from "./session"

const title = "Evidence at the boundary"
const reader = "/documents/018f0000-0000-7000-8000-00000000f001"

test.beforeEach(async ({ context, request }) => {
  await request.post(`${mockUrl}/__mock/reset`)
  await holdSession(context, "owner-credential")
})

test("a new tag of a document limits the search to it", async ({ page }) => {
  await page.goto(reader)
  await page.getByLabel("Add a tag").fill("Law")
  await page.keyboard.press("Enter")
  await expect(page.getByText("The document has the tag Law.")).toBeVisible()

  await page.getByRole("link", { name: "Law" }).press("Enter")

  await expect(page.getByLabel("Tag", { exact: true })).toHaveValue(/.+/)
  await expect(page.locator("option:checked", { hasText: "Law" })).toHaveCount(
    1
  )
  await expect(page.getByRole("link", { name: title })).toBeVisible()
})

test("a document goes into a new collection", async ({ page }) => {
  await page.goto("/collections")
  await page.getByLabel("New collection").fill("Later")
  await page.keyboard.press("Enter")
  await expect(page.getByRole("link", { name: "Open Later" })).toBeVisible()

  await page.goto(reader)
  await page.getByLabel("Collection", { exact: true }).selectOption("Later")
  await page.getByRole("button", { name: "Put into the collection" }).click()
  await expect(
    page.getByText("The document is in the collection Later.")
  ).toBeVisible()

  await page.goto("/collections")
  await page.getByRole("link", { name: "Later" }).click()
  await expect(
    page.getByRole("heading", { level: 1, name: "Later" })
  ).toBeVisible()
  await expect(page.getByRole("link", { name: title })).toBeVisible()
})

test("the keyboard moves a document and keeps its place", async ({ page }) => {
  await page.goto("/collections/018f0000-0000-7000-8000-00000000f301")
  const documents = page.getByRole("list", { name: "Documents" })
  await expect(documents.getByRole("link").first()).toHaveText(title)

  await page.getByRole("button", { name: `Move ${title} down` }).focus()
  await page.keyboard.press("Enter")

  await expect(documents.getByRole("link").last()).toHaveText(title)
  await expect(
    page.getByRole("button", { name: `Move ${title} down` })
  ).toBeFocused()
  await page.reload()
  await expect(documents.getByRole("link").last()).toHaveText(title)
})

test("a favorite stays after a reload", async ({ page }) => {
  await page.goto(reader)
  await page.getByRole("button", { name: "Add to favorites" }).press("Enter")
  await expect(page.getByText("Added to favorites.")).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Remove from favorites" })
  ).toBeFocused()

  await page.reload()
  await expect(page.getByText("Favorite", { exact: true })).toBeVisible()
})
