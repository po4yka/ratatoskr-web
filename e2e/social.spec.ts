import { holdSession, mockUrl } from "./session"
import { expect, test } from "./test"

test.beforeEach(async ({ context, request }) => {
  await request.post(`${mockUrl}/__mock/reset`)
  await holdSession(context, "owner-credential")
})

test("a post of Threads opens by keyboard and leads to its analysis", async ({
  page,
}) => {
  await page.goto("/social/threads")
  const posts = page.getByRole("list", { name: "Posts" })
  await expect(
    posts.getByText("A post as the browser of the user showed it")
  ).toBeVisible()
  await posts.getByRole("link").last().press("Enter")
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused()
  await expect(page.getByText("A short reply about composition")).toBeVisible()
  await expect(
    page.getByRole("link", { name: "Open the analysis" })
  ).toBeVisible()
})

test("a post of Instagram shows its text and leads to the provider", async ({
  page,
}) => {
  await page.goto("/social/instagram")
  await page.getByRole("link", { name: /^Post without an author/ }).click()
  await expect(
    page.getByRole("link", { name: "Open the post at Instagram" })
  ).toHaveAttribute("href", "https://www.instagram.com/reel/Example1/")
  await expect(
    page.getByText("A synthetic reel about composition")
  ).toBeVisible()
})
