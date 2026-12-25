import { AxeBuilder } from "@axe-core/playwright"
import type { Page } from "@playwright/test"
import { holdSession, mockUrl } from "./session"
import { expect, test } from "./test"

/** The contrast of the page as it is now, after its transitions. */
async function expectContrast(page: Page) {
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map(({ finished }) => finished))
  )
  const { violations } = await new AxeBuilder({ page })
    .withRules(["color-contrast"])
    .analyze()
  expect(
    violations.flatMap(({ nodes }) => nodes.map((node) => node.failureSummary))
  ).toEqual([])
}

for (const theme of ["light", "dark"] as const) {
  test(`destructive controls keep their contrast · ${theme}`, async ({
    context,
    page,
    request,
  }) => {
    await request.post(`${mockUrl}/__mock/reset`)
    await holdSession(context, "owner-credential")
    await page.addInitScript(
      (selected) => localStorage.setItem("theme", selected),
      theme
    )
    await page.goto("/collections/018f0000-0000-7000-8000-00000000f301")

    const open = page.getByRole("button", { name: "Delete the collection…" })
    await expect(open).toBeVisible()
    await expectContrast(page)
    await open.hover()
    await expectContrast(page)

    await open.click()
    const confirm = page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Delete the collection" })
    await expect(confirm).toBeVisible()
    await expectContrast(page)
    await confirm.hover()
    await expectContrast(page)
  })
}
