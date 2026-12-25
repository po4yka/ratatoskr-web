import { expect, test } from "@playwright/test"
import { holdSession, mockUrl } from "./session"

test.beforeEach(async ({ context, request }) => {
  await request.post(`${mockUrl}/__mock/reset`)
  await holdSession(context, "owner-credential")
})

test("a repository leads to its analysis by the keyboard", async ({ page }) => {
  await page.goto("/github")
  await expect(page.getByText("Widgets for <b>everyone</b>")).toBeVisible()
  await page.getByRole("button", { name: "Load more" }).press("Enter")
  await expect(page.getByRole("link", { name: "acme/unread" })).toBeVisible()

  await page.getByRole("link", { name: "acme/widget-1" }).press("Enter")
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused()
  await page.getByRole("link", { name: "Open the analysis" }).press("Enter")
  await expect(
    page.getByRole("heading", { level: 1, name: "Evidence at the boundary" })
  ).toBeVisible()
})

test("a star list filters, and the address keeps the filter", async ({
  page,
}) => {
  await page.goto("/github")
  await page.getByLabel("Star list").selectOption({ label: "Tools" })
  await expect(
    page.getByText("No repository matches these filters.")
  ).toBeVisible()

  await page.reload()
  await expect(page.getByLabel("Star list").locator(":checked")).toHaveText(
    "Tools"
  )
  await page.goBack()
  await expect(page.getByRole("link", { name: "acme/widget-1" })).toBeVisible()
})

test("a service that is down leaves the rest of the client", async ({
  page,
}) => {
  await page.route("**/v1/gh/**", (route) =>
    route.fulfill({
      status: 503,
      json: {
        code: "edge.upstream_unavailable",
        message: "The service is not available.",
        retryable: true,
      },
    })
  )
  await page.goto("/github")
  await expect(
    page.getByText("GitHub Catalog does not answer now.").first()
  ).toBeVisible()
  await page.getByRole("link", { name: "Search", exact: true }).click()
  await expect(
    page.getByRole("link", { name: "Evidence at the boundary" })
  ).toBeVisible()
})
