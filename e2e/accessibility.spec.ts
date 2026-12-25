import AxeBuilder from "@axe-core/playwright"
import { holdSession, mockUrl } from "./session"
import { expect, test } from "./test"

test.beforeEach(async ({ request }) => {
  await request.post(`${mockUrl}/__mock/reset`)
})

const routes = [
  { name: "status", path: "/status", credential: null },
  { name: "member ops", path: "/ops", credential: "member-credential" },
  { name: "owner operations", path: "/ops", credential: "owner-credential" },
  {
    name: "owner schedules",
    path: "/ops/schedules",
    credential: "owner-credential",
  },
  { name: "owner audit", path: "/ops/audit", credential: "owner-credential" },
  {
    name: "site sign-in",
    path: "/sites/blog/sign-in?challenge=iMnq5o6zALKXGivsnlom_0F5_WYda32GHkxlV7mq7hQ&return=%2F",
    credential: "owner-credential",
  },
  { name: "sessions", path: "/sessions", credential: "owner-credential" },
  { name: "devices", path: "/devices", credential: "owner-credential" },
  { name: "passkeys", path: "/passkeys", credential: "owner-credential" },
  { name: "login", path: "/login", credential: null },
  {
    name: "search",
    path: "/",
    credential: "owner-credential",
    content: "Evidence at the boundary",
  },
  {
    name: "reader",
    path: "/documents/018f0000-0000-7000-8000-00000000f001",
    credential: "owner-credential",
    // It is in the last part, so the whole document is there.
    content: "The analysis did not get this sentence.",
  },
  {
    name: "tags",
    path: "/tags",
    credential: "owner-credential",
    content: "1 document",
  },
  {
    name: "collections",
    path: "/collections",
    credential: "owner-credential",
    content: "2 documents. Changed",
  },
  {
    name: "one collection",
    path: "/collections/018f0000-0000-7000-8000-00000000f301",
    credential: "owner-credential",
    content: "A second document",
  },
  {
    name: "capture",
    path: "/capture",
    credential: "owner-credential",
    content: "Capture a PDF file",
  },
  {
    name: "capture operation",
    path: "/operations/018f0000-0000-7000-8000-000000000103",
    credential: "owner-credential",
    content: "Stop…",
  },
  {
    name: "github",
    path: "/github",
    credential: "owner-credential",
    content: "acme/widget-1",
  },
  {
    name: "one repository",
    path: "/github/018f0000-0000-7000-8000-000000000001",
    credential: "owner-credential",
    content: "Open the analysis",
  },
  {
    name: "connections",
    path: "/connections",
    credential: "owner-credential",
    content: "octo-reader",
  },
  {
    name: "Claude conversations",
    path: "/archives/claude",
    credential: "owner-credential",
    content: "Conversation c-soil",
  },
  {
    name: "one Claude conversation",
    path: "/archives/claude/conversations/01991000-0000-7000-8000-000000000002",
    credential: "owner-credential",
    content: "Alternative 2 of 2",
  },
  {
    name: "one Claude project",
    path: "/archives/claude/projects/01991000-0000-7000-8000-000000000001",
    credential: "owner-credential",
    content: "Answer like a gardener.",
  },
  {
    name: "one Claude Artifact",
    path: "/archives/claude/artifacts/01991000-0000-7000-8000-000000000006",
    credential: "owner-credential",
    content: "# Bed with clay",
  },
  {
    name: "Claude imports",
    path: "/archives/claude/imports",
    credential: "owner-credential",
    content: "Partly imported",
  },
  {
    name: "the posts of Threads",
    path: "/social/threads",
    credential: "owner-credential",
    content: "Imported with warnings",
  },
  {
    name: "one post of Threads",
    path: "/social/threads/4b83aedb-b22e-53ce-8d85-e799accf8a15",
    credential: "owner-credential",
    content: "Open the analysis",
  },
  {
    name: "one post of Instagram",
    path: "/social/instagram/398b382a-2a10-5f4c-8bb3-cebf630bba3e",
    credential: "owner-credential",
    content: "A synthetic reel about composition",
  },
  {
    name: "Git Vault",
    path: "/vault",
    credential: "owner-credential",
    content: "GitHub did not answer. Vault tries again.",
  },
  {
    name: "one mirror",
    path: "/vault/018f0000-0000-7000-8000-000000000101",
    credential: "owner-credential",
    content: "Not checked yet",
  },
] as const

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
