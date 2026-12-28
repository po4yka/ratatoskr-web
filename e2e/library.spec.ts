import { holdSession, mockUrl } from "./session"
import { expect, test } from "./test"

const address = "/documents/018f0000-0000-7000-8000-00000000f001"
const title = "Evidence at the boundary"

test.beforeEach(async ({ request }) => {
  await request.post(`${mockUrl}/__mock/reset`)
})

test("a search leads to the text, and the read state comes back to the list", async ({
  context,
  page,
}) => {
  await holdSession(context, "owner-credential")
  await page.goto("/")
  await page.getByRole("searchbox", { name: "Search archive" }).fill("evidence")
  await page.keyboard.press("Enter")

  await expect(page.locator("mark")).toHaveText("evidence")
  await expect(page).toHaveURL(/\?q=evidence$/)
  await page.getByRole("link", { name: title }).press("Enter")

  await expect(
    page.getByRole("heading", { level: 1, name: title })
  ).toBeFocused()
  await page.getByRole("button", { name: "Mark as read" }).click()
  await expect(page.getByText("Marked as read.")).toBeVisible()

  await page.goBack()
  await expect(page.getByRole("listitem").getByText("Read")).toBeVisible()
  await expect(
    page.getByRole("searchbox", { name: "Search archive" })
  ).toHaveValue("evidence")
})

test("a key point leads to its passage in a later part", async ({
  context,
  page,
}) => {
  await holdSession(context, "owner-credential")
  await page.setViewportSize({ width: 320, height: 600 })
  await page.goto(address)

  await page.getByRole("button", { name: "Passage 1 of key point 2" }).click()

  const passage = page.getByText("The analysis did not get this sentence.")
  await expect(passage).toBeInViewport()
  await expect(page.locator(":focus")).toContainText("did not get this")
})

test("the address that the bot sends opens after a sign-in", async ({
  page,
}) => {
  await page.goto(address)
  await page.getByLabel("Sign-in code").fill("OWNE-ROOO-OOOI")
  await page.keyboard.press("Enter")

  await expect(
    page.getByRole("heading", { level: 1, name: title })
  ).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`${address}$`))
})

test("a deleted item leaves the search, after a question on the keyboard", async ({
  context,
  page,
}) => {
  await holdSession(context, "owner-credential")
  await page.goto(address)
  await page
    .getByRole("button", { name: "Delete from the library…" })
    .press("Enter")

  const question = page.getByRole("alertdialog", { name: `Delete ${title}?` })
  await expect(
    question.getByRole("button", { name: "Keep the item" })
  ).toBeFocused()
  await question.getByRole("button", { name: "Delete the item" }).press("Enter")

  await expect(page.getByText("The item is deleted.")).toBeVisible()
  await page.goto(address)
  await expect(
    page.getByRole("heading", { name: "No such document" })
  ).toBeVisible()
})

test("a refused new analysis says why and leads back", async ({
  context,
  page,
}) => {
  await holdSession(context, "owner-credential")
  await page.goto(address)
  await page.getByRole("button", { name: "Analyse again…" }).click()
  await page.getByRole("button", { name: "Analyse again", exact: true }).click()

  await expect(
    page.getByText("The limit for new analyses is used up.")
  ).toBeVisible()
  await page.getByRole("link", { name: "Back to the item" }).click()
  await expect(
    page.getByRole("heading", { level: 1, name: title })
  ).toBeVisible()
})
