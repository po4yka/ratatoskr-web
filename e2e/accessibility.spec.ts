import AxeBuilder from "@axe-core/playwright"
import { routes } from "./accessible-pages"
import { holdSession, mockUrl } from "./session"
import { expect, test } from "./test"

test.beforeEach(async ({ request }) => {
  await request.post(`${mockUrl}/__mock/reset`)
})

const themes = ["light", "dark"] as const
const viewports = [
  { name: "narrow", width: 320, height: 720 },
  { name: "wide", width: 1280, height: 800 },
] as const

for (const route of routes) {
  for (const theme of themes) {
    for (const viewport of viewports) {
      test(`${route.name} · ${theme} · ${viewport.name} has no serious axe finding`, async ({
        page,
      }) => {
        await page.setViewportSize(viewport)
        if (route.credential !== null)
          await holdSession(page.context(), route.credential)
        await page.addInitScript((selectedTheme) => {
          localStorage.setItem("theme", selectedTheme)
        }, theme)
        await page.goto(route.path)
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
        // The heading of these pages is there before their data.
        if ("content" in route)
          await expect(page.getByText(route.content)).toBeVisible()

        const result = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze()
        const blocking = result.violations.filter(
          (violation) =>
            violation.impact === "serious" || violation.impact === "critical"
        )
        expect(blocking).toEqual([])
        expect(await page.getByRole("main").count()).toBe(1)

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        )
        expect(overflow).toBeLessThanOrEqual(1)

        const smallTargets = await page
          .locator("a, button, input, select, textarea")
          .evaluateAll((elements) =>
            elements.flatMap((element) => {
              if (element.classList.contains("sr-only")) return []
              const rect = element.getBoundingClientRect()
              if (rect.width === 0 || rect.height === 0) return []
              return rect.width < 24 || rect.height < 24
                ? [
                    `${element.tagName}:${Math.round(rect.width)}x${Math.round(rect.height)}`,
                  ]
                : []
            })
          )
        expect(smallTargets).toEqual([])
      })
    }
  }
}
