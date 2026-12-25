import { holdSession, mockUrl } from "./session"
import { expect, test } from "./test"

test.beforeEach(async ({ context, page, request }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await request.post(`${mockUrl}/__mock/reset`)
  await holdSession(context, "owner-credential")
})

test("the keyboard leaves the branch that ChatGPT showed and comes back", async ({
  page,
}) => {
  await page.goto("/archives/chatgpt")
  await page.getByRole("link", { name: "Soil", exact: true }).press("Enter")
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused()
  const messages = page.getByRole("list", { name: "Messages" })
  await expect(messages.getByText("Which soil suits <roses>?")).toBeVisible()
  await expect(messages.getByText("Loam.", { exact: true })).toBeVisible()

  const next = page.getByRole("button", { name: "Next alternative" })
  await next.press("Enter")
  await expect(messages.getByText("Clay works too.")).toBeVisible()
  await expect(next).toBeFocused()

  const back = page.getByRole("button", {
    name: "Open the branch of ChatGPT",
  })
  await back.press("Enter")
  await expect(messages.getByText("Loam.", { exact: true })).toBeVisible()
  await expect(back).toBeFocused()

  const file = messages.getByText("What the export says about the file")
  await expect(file).toBeHidden()
  await messages.getByText("Attachment: soil.txt").press("Enter")
  await expect(file).toBeVisible()
})
