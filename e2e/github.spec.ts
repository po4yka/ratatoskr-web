import AxeBuilder from "@axe-core/playwright"
import { holdSession, mockUrl } from "./session"
import { expect, test } from "./test"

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

test("a repository is tracked and given up by the keyboard", async ({
  page,
}) => {
  await page.goto("/github/018f0000-0000-7000-8000-000000000002")
  await page.getByRole("button", { name: "Track…" }).press("Enter")
  const question = page.getByRole("alertdialog", { name: "Track acme/unread?" })
  await expect(
    question.getByRole("button", { name: "Do not track it" })
  ).toBeFocused()
  // A dialog that still fades in has less contrast.
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map(({ finished }) => finished))
  )
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id }) => id)).toEqual([])

  await question
    .getByRole("button", { name: "Track it", exact: true })
    .press("Enter")
  await expect(page.getByText("Starred, tracked")).toBeVisible()
  const outcome = page.getByRole("status").filter({ hasText: "It is done." })
  await expect(outcome).toBeFocused()
  await expect(outcome).toContainText("A backup is asked for.")

  await page.getByRole("button", { name: "Stop tracking…" }).press("Enter")
  const undo = page.getByRole("alertdialog", {
    name: "Stop tracking acme/unread?",
  })
  await expect(undo).toContainText("You still star it")
  await expect(
    undo.getByRole("button", { name: "Keep tracking it" })
  ).toBeFocused()
  await undo
    .getByRole("button", { name: "Stop tracking it", exact: true })
    .press("Enter")
  await expect(outcome).toContainText("You do not track it any more.")
  await expect(page.getByRole("button", { name: "Track…" })).toBeVisible()

  // The star is the last tie, so the repository leaves the catalog.
  await page.getByRole("button", { name: "Remove the star…" }).press("Enter")
  const last = page.getByRole("alertdialog", {
    name: "Remove your star from acme/unread at GitHub?",
  })
  await expect(last).toContainText("The repository leaves your catalog")
  await last
    .getByRole("button", { name: "Remove the star", exact: true })
    .press("Enter")
  await expect(outcome).toContainText("The star at GitHub is gone.")
  await expect(outcome).toBeFocused()
  await expect(page.getByText(/^Your catalog has no repository/)).toBeVisible()
  await expect(page.getByRole("button", { name: /star|track/i })).toHaveCount(0)
})
