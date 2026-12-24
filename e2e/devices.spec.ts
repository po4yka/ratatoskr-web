import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"
import { holdSession, mockUrl } from "./session"

test.beforeEach(async ({ context, page, request }) => {
  await request.post(`${mockUrl}/__mock/reset`)
  await holdSession(context, "owner-credential")
  await page.goto("/devices")
  await expect(page.getByText("Work laptop")).toBeVisible()
})

for (const theme of ["light", "dark"] as const) {
  test(`a pairing code is shown, copied and fits a narrow page · ${theme}`, async ({
    context,
    page,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"])
    await page.setViewportSize({ width: 320, height: 720 })
    await page.evaluate((value) => localStorage.setItem("theme", value), theme)
    await page.reload()

    await page
      .getByRole("button", { name: "Pair the browser extension" })
      .click()

    const panel = page.getByRole("region", {
      name: "Code for the browser extension",
    })
    await expect(panel.getByRole("heading")).toBeFocused()
    await panel.getByRole("button", { name: "Copy the code" }).click()
    await expect(panel.getByText("The code is copied.")).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "synthetic-pairing-code-000000000000000000001"
    )
    // Every control keeps the margin of the page.
    const right = await page
      .getByRole("heading", { level: 1 })
      .evaluate((heading) => heading.getBoundingClientRect().right)
    for (const button of await page.getByRole("main").getByRole("button").all())
      expect(
        await button.evaluate((b) => b.getBoundingClientRect().right)
      ).toBeLessThanOrEqual(right)
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map((violation) => violation.id)).toEqual([])
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      )
    ).toBeLessThanOrEqual(1)
  })
}

test("a device is revoked with the keyboard alone, and stays away", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Revoke Work laptop" }).focus()
  await page.keyboard.press("Enter")
  await expect(
    page.getByRole("button", { name: "Keep the device" })
  ).toBeFocused()

  await page.keyboard.press("Tab")
  await page.keyboard.press("Enter")

  await expect(page.getByText("Work laptop is revoked.")).toBeFocused()
  await page.reload()
  await expect(page.getByText("Mobile app without a name")).toBeVisible()
  await expect(page.getByText("Work laptop")).toHaveCount(0)
})

test("the account menu leads to the devices", async ({ page }) => {
  await page.goto("/sessions")
  await page.getByRole("button", { name: "Account" }).click()
  await page.getByRole("menuitem", { name: "Devices" }).click()

  await expect(
    page.getByRole("heading", { name: "Devices", level: 1 })
  ).toBeVisible()
})
