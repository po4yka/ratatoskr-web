import { holdSession, mockUrl } from "./session"
import { expect, test } from "./test"

test.beforeEach(async ({ request }) => {
  await request.post(`${mockUrl}/__mock/reset`)
})

test("owner reads bounded operational views without private diagnostics", async ({
  page,
}) => {
  await holdSession(page.context(), "owner-credential")
  await page.goto("/ops")

  await expect(
    page.getByRole("heading", { name: /recent operations/i })
  ).toBeVisible()
  await expect(page.getByText(/^failed$/i)).toBeVisible()
  await expect(page.getByText(/partially succeeded/i)).toBeVisible()
  await expect(page.getByText("content.extraction.failed")).toBeVisible()
  await expect(page.getByText(/stack|payload|diagnostic/i)).toHaveCount(0)

  await page.getByRole("button", { name: "Operations" }).click()
  await page.getByRole("menuitem", { name: "Schedules" }).click()
  await expect(
    page.getByRole("heading", { name: /schedule status/i })
  ).toBeVisible()
  await expect(page.getByText(/^disabled$/i)).toBeVisible()
  await expect(page.getByText(/^failed$/i)).toBeVisible()

  await page.getByRole("button", { name: "Operations" }).click()
  await page.getByRole("menuitem", { name: "Audit" }).click()
  await expect(
    page.getByRole("heading", { name: /audit trail/i })
  ).toBeVisible()
  await expect(page.getByText("operation.read")).toBeVisible()
  await expect(page.getByText(/unknown actor/i)).toBeVisible()
})

test("member cannot discover or deep-link to owner operations", async ({
  page,
}) => {
  await holdSession(page.context(), "member-credential")
  await page.goto("/ops")

  await expect(
    page.getByRole("heading", {
      name: /not available in this deployment/i,
    })
  ).toBeVisible()
  await expect(page.getByRole("link", { name: /^operations$/i })).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Operations" })).toHaveCount(0)
})

test("owner reads the model costs with the keyboard", async ({ page }) => {
  await holdSession(page.context(), "owner-credential")
  await page.goto("/ops")
  await page.getByRole("button", { name: "Operations" }).press("Enter")
  await page.getByRole("menuitem", { name: "Model costs" }).press("Enter")

  await expect(
    page.getByRole("heading", { level: 1, name: "Model costs" })
  ).toBeFocused()
  await expect(page.getByText(/an estimate.*not a bill/)).toBeVisible()
  await expect(page.getByRole("region", { name: "New work" })).toContainText(
    "200,000 of 200,000. The limit is reached."
  )

  const rows = page.getByRole("table").getByRole("row")
  // The head, four rows and the total.
  await expect(rows).toHaveCount(6)
  await page.getByLabel("Days in the table").focus()
  await page.keyboard.press("ArrowDown")
  await expect(rows).toHaveCount(7)
  await expect(page).toHaveURL(/\/ops\/model-usage\?days=92$/)
  await page.keyboard.press("Tab")
  await expect(page.getByRole("region", { name: "Calls by day" })).toBeFocused()
})
