import { holdSession, mockUrl } from "./session"
import { expect, test } from "./test"

// The browser draws native controls and scroll bars by this property.
for (const [theme, system] of [
  ["dark", "light"],
  ["light", "dark"],
] as const)
  test(`native controls are ${theme} with the theme, also on a ${system} system`, async ({
    context,
    page,
    request,
  }) => {
    await request.post(`${mockUrl}/__mock/reset`)
    await holdSession(context, "owner-credential")
    await page.emulateMedia({ colorScheme: system })
    await page.addInitScript(
      (value) => localStorage.setItem("theme", value),
      theme
    )
    await page.goto("/ask")
    const checkbox = page.getByRole("checkbox", { name: "Articles" })
    await expect(checkbox).toHaveCSS("color-scheme", theme)
    await expect(page.locator("html")).toHaveCSS("color-scheme", theme)
  })
