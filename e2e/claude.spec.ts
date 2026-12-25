import { expect, test } from "@playwright/test"
import { holdSession, mockUrl } from "./session"

test.beforeEach(async ({ context, request }) => {
  await request.post(`${mockUrl}/__mock/reset`)
  await holdSession(context, "owner-credential")
})

test("the keyboard moves between the branches of a conversation", async ({
  page,
}) => {
  await page.goto("/archives/claude")
  await page.getByRole("link", { name: "Conversation c-soil" }).press("Enter")
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused()
  const messages = page.getByRole("list", { name: "Messages" })
  await expect(messages.getByText("Which soil suits <roses>?")).toBeVisible()
  await expect(messages.getByText("Clay works too.")).toBeVisible()

  const previous = page.getByRole("button", { name: "Previous alternative" })
  await previous.press("Enter")
  await expect(messages.getByText("Loam. Here is a plan.")).toBeVisible()
  await expect(messages.getByText("Clay works too.")).toHaveCount(0)
  await expect(previous).toBeFocused()

  const thinking = messages.getByText("Roses like loam.")
  await expect(thinking).toBeHidden()
  await messages.getByText("Thinking").press("Enter")
  await expect(thinking).toBeVisible()
})

test("a conversation leads to its Artifacts, and their versions open", async ({
  page,
}) => {
  await page.goto(
    "/archives/claude/conversations/01991000-0000-7000-8000-000000000002"
  )
  await page.getByRole("link", { name: "Its Artifacts" }).click()
  await page.getByRole("link", { name: "Bed plan" }).click()
  await expect(page.getByText("# Bed with clay")).toBeVisible()

  await page.getByRole("link", { name: "Version 1" }).click()
  await expect(page.getByText("# Bed", { exact: true })).toBeVisible()
  await page.goBack()
  await expect(page.getByText("# Bed with clay")).toBeVisible()
})
