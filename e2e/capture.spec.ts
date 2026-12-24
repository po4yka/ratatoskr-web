import { expect, test } from "@playwright/test"
import { holdSession, mockUrl } from "./session"

test("a running analysis stops only when the server says so", async ({
  context,
  page,
  request,
}) => {
  await request.post(`${mockUrl}/__mock/reset`)
  await holdSession(context, "owner-credential")
  await page.goto("/operations/018f0000-0000-7000-8000-000000000103")
  await expect(page.getByText(/its analysis still runs/i)).toBeVisible()

  await page.getByRole("button", { name: "Stop…" }).press("Enter")
  await expect(page.getByRole("button", { name: "Let it run" })).toBeFocused()
  await page.getByRole("button", { name: "Stop the capture" }).press("Enter")

  await expect(page.getByText(/you asked to stop it/i)).toBeFocused()
  await expect(page.getByText("cancelled")).toBeVisible()
  await expect(page.getByText(/has no analysis/i)).toBeVisible()
})
