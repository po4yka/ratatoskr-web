import AxeBuilder from "@axe-core/playwright"
import type { APIRequestContext, Page } from "@playwright/test"
import { holdSession, mockUrl } from "./session"
import { expect, test } from "./test"

const refreshPath = "/v1/sessions/browser/refresh"

test.beforeEach(async ({ request }) => {
  await request.post(`${mockUrl}/__mock/reset`)
})

async function requestsTo(request: APIRequestContext, path: string) {
  const response = await request.get(`${mockUrl}/__mock/requests`)
  const all = (await response.json()) as { method: string; path: string }[]
  return all.filter((entry) => entry.path === path)
}

const heading = (page: Page) =>
  page.getByRole("heading", { name: /sign in to ratatoskr/i })

async function signIn(page: Page, code: string) {
  await page.getByLabel("Sign-in code").fill(code)
  await page.keyboard.press("Enter")
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Account" }).click()
  await page.getByRole("menuitem", { name: /sign out/i }).click()
  await page.getByRole("button", { name: "Sign out", exact: true }).click()
}

test("a code opens the page that was asked for, and no script sees the credential", async ({
  page,
}) => {
  await page.goto("/ops")
  await expect(heading(page)).toBeVisible()
  await expect(page.getByLabel("Sign-in code")).toBeFocused()

  await signIn(page, " owne-rooo oooi ")

  await expect(
    page.getByRole("heading", { name: /recent operations/i })
  ).toBeVisible()
  const cookie = (await page.context().cookies("https://127.0.0.1")).find(
    ({ name }) => name === "__Host-ratatoskr-session"
  )
  expect(cookie).toMatchObject({
    httpOnly: true,
    secure: true,
    sameSite: "Strict",
  })
  const visible = await page.evaluate(() =>
    JSON.stringify([
      document.cookie,
      { ...localStorage },
      { ...sessionStorage },
    ])
  )
  expect(visible).not.toContain(cookie!.value)
  expect(visible).not.toMatch(/credential|owne/i)

  await page.reload()
  await expect(
    page.getByRole("heading", { name: /recent operations/i })
  ).toBeVisible()
})

test("a pasted code keeps its dashes and its spaces", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await page.goto("/ops")
  await expect(page.getByLabel("Sign-in code")).toBeFocused()
  await page.evaluate(() => navigator.clipboard.writeText("0WNE-R000-0001 "))
  await page.keyboard.press("ControlOrMeta+V")
  await page.keyboard.press("Enter")

  await expect(
    page.getByRole("heading", { name: /recent operations/i })
  ).toBeVisible()
})

for (const theme of ["light", "dark"] as const) {
  test(`a used code is refused, and the message reaches a screen reader · ${theme}`, async ({
    page,
  }) => {
    await page.addInitScript((selected) => {
      localStorage.setItem("theme", selected)
    }, theme)
    await page.goto("/")
    await signIn(page, "ABCD-EFGH-JKMN")

    await expect(page.getByRole("alert")).toContainText(/not accepted/i)
    await expect(page.getByLabel("Sign-in code")).toBeFocused()
    await expect(page.getByLabel("Sign-in code")).toHaveAccessibleDescription(
      /not accepted/i
    )
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze()
    expect(result.violations).toEqual([])
  })
}

test("a deployment without web sign-in says so", async ({ page, request }) => {
  await request.post(`${mockUrl}/__mock/web-sign-in/off`)
  await page.goto("/")
  await signIn(page, "0WNE-R000-0001")

  await expect(page.getByRole("alert")).toContainText(/not set up/i)
})

test("a sign-out ends the session at the server and in the other tab", async ({
  page,
  context,
  request,
}) => {
  await holdSession(context, "owner-credential")
  await page.goto("/ops")
  const other = await context.newPage()
  await other.goto("/ops/audit")
  await expect(other.getByRole("heading", { name: /audit/i })).toBeVisible()

  await signOut(page)

  await expect(page.getByText("You are signed out.")).toBeVisible()
  await expect(heading(other)).toBeVisible()
  await expect(other.getByText(/your session ended/i)).toBeVisible()
  expect(
    (await requestsTo(request, "/v1/sessions/browser")).map(
      ({ method }) => method
    )
  ).toEqual(["DELETE"])

  await page.reload()
  await expect(heading(page)).toBeVisible()
})

test("a sign-out without a connection claims nothing and works later", async ({
  page,
  context,
}) => {
  await holdSession(context, "owner-credential")
  await page.goto("/ops")
  await expect(
    page.getByRole("heading", { name: /recent operations/i })
  ).toBeVisible()
  await page.route("**/v1/sessions/browser", (route) =>
    route.abort("connectionfailed")
  )

  await signOut(page)

  await expect(page.getByRole("alert")).toContainText(/may still be signed in/i)
  await page.unroute("**/v1/sessions/browser")
  await page.getByRole("button", { name: "Try again" }).click()
  await expect(page.getByText("You are signed out.")).toBeVisible()
})

test("two open tabs replace a day-old cookie once and both stay signed in", async ({
  page,
  context,
  request,
}) => {
  await holdSession(context, "owner-credential")
  await page.goto("/status")
  await page.evaluate(
    (refreshedAt) =>
      localStorage.setItem(
        "ratatoskr.session",
        JSON.stringify({
          sessionId: "018f0000-0000-7000-8000-000000000001",
          userId: "018f0000-0000-7000-8000-000000000001",
          refreshedAt,
        })
      ),
    Date.UTC(2026, 0, 1)
  )
  const other = await context.newPage()

  await Promise.all([page.goto("/ops"), other.goto("/ops")])

  for (const tab of [page, other])
    await expect(
      tab.getByRole("heading", { name: /recent operations/i })
    ).toBeVisible()
  await expect
    .poll(async () => (await requestsTo(request, refreshPath)).length)
    .toBe(1)
  await page.getByRole("button", { name: "Operations" }).click()
  await page.getByRole("menuitem", { name: "Schedules" }).click()
  await expect(
    page.getByRole("heading", { name: /schedule status/i })
  ).toBeVisible()
  await expect(page.getByText(/^disabled$/i)).toBeVisible()
  expect(await requestsTo(request, refreshPath)).toHaveLength(1)
})

test("a session that the server ended opens the sign-in and returns to the page", async ({
  page,
  context,
}) => {
  await holdSession(context, "owner-credential")
  await page.goto("/ops")
  await expect(
    page.getByRole("heading", { name: /recent operations/i })
  ).toBeVisible()

  await context.clearCookies()
  await page.getByRole("button", { name: "Operations" }).click()
  await page.getByRole("menuitem", { name: "Schedules" }).click()

  await expect(heading(page)).toBeVisible()
  await expect(page.getByText(/your session ended/i)).toBeVisible()
  await signIn(page, "0WNE-R000-0001")
  await expect(
    page.getByRole("heading", { name: /schedule status/i })
  ).toBeVisible()
})

// Platform sends this address in a message, so it is opened directly.
test("a link to the feeds opens them after the sign-in", async ({ page }) => {
  await page.goto("/feeds")
  await expect(heading(page)).toBeVisible()
  await signIn(page, "0WNE-R000-0001")
  await expect(
    page.getByRole("heading", { level: 1, name: "Feeds" })
  ).toBeVisible()
  await expect(page).toHaveURL(/\/feeds$/)
})
