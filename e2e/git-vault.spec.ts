import { expect, test } from "@playwright/test"
import { holdSession, mockUrl } from "./session"

test.beforeEach(async ({ context, request }) => {
  await request.post(`${mockUrl}/__mock/reset`)
  await holdSession(context, "owner-credential")
})

test("a mirror opens by keyboard and shows what protects its snapshots", async ({
  page,
}) => {
  await page.goto("/vault")
  const mirrors = page.getByRole("list", { name: "Mirrors", exact: true })
  await expect(mirrors.getByText(/^No backup yet/)).toBeVisible()
  await mirrors
    .getByRole("link", { name: "acme/widget-1", exact: true })
    .press("Enter")
  await expect(
    page.getByRole("heading", { level: 1, name: "acme/widget-1" })
  ).toBeFocused()
  const snapshots = page.getByRole("list", { name: "Snapshots" })
  await expect(snapshots.getByText("Not checked yet")).toBeVisible()
  await expect(
    snapshots.getByText(/Vault protects this older copy/)
  ).toBeVisible()
})

test("the mirror of a wiki without a backup says why", async ({ page }) => {
  await page.goto("/vault")
  await page.getByRole("link", { name: "Wiki of acme/widget-1" }).click()
  await expect(
    page.getByText("Vault keeps no snapshot of this mirror.")
  ).toBeVisible()
  await expect(
    page.getByText("GitHub did not answer. Vault tries again.")
  ).toBeVisible()
})
