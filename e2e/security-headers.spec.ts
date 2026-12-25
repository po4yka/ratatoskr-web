import { securityHeaders } from "../scripts/security-headers"
import { holdSession, mockUrl } from "./session"
import { expect, test } from "./test"

const headers = Object.entries(securityHeaders()).map(([name, value]) => [
  name.toLowerCase(),
  value,
])

test.beforeEach(async ({ context, request }) => {
  await request.post(`${mockUrl}/__mock/reset`)
  await holdSession(context, "owner-credential")
})

for (const path of ["/", "/vault", "/favicon.svg"])
  test(`${path} has the headers of the nginx file`, async ({ request }) => {
    const answer = await request.get(path)
    expect(answer.ok()).toBe(true)
    expect(answer.headers()).toMatchObject(Object.fromEntries(headers))
  })

test("the theme changes within the policy, without a transition", async ({
  page,
}) => {
  await page.goto("/vault")
  await page.getByRole("button", { name: "Dark" }).click()
  await expect(page.locator("html")).toHaveClass(/dark/)
  await page.getByRole("button", { name: "Light" }).click()
  await expect(page.locator("html")).toHaveClass(/light/)
})

test("the browser reports what the policy refuses", async ({
  page,
  policyViolations,
}) => {
  await page.goto("/status")
  await page.evaluate(() => {
    const style = document.createElement("style")
    style.textContent = "body { color: red }"
    document.head.append(style)
  })
  await expect.poll(() => policyViolations).toHaveLength(1)
  expect(policyViolations.splice(0)[0]).toContain("style-src-elem")
})
