import AxeBuilder from "@axe-core/playwright"
import type { Page } from "@playwright/test"
import { mockUrl } from "./session"
import { expect, test } from "./test"

// WebAuthn takes a host name and no address, so these tests use `localhost`.
const client = "http://localhost:4173"

test.beforeEach(async ({ request }) => {
  await request.post(`${mockUrl}/__mock/reset`)
})

/** An authenticator of Chromium that holds passkeys and verifies its user. */
async function plugInAuthenticator(page: Page) {
  const browser = await page.context().newCDPSession(page)
  await browser.send("WebAuthn.enable")
  await browser.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  })
}

async function signInWithCode(page: Page) {
  await page.goto(`${client}/passkeys`)
  await page.getByLabel("Sign-in code").fill("OWNE-ROOO-OOOI")
  await page.keyboard.press("Enter")
  await expect(
    page.getByRole("heading", { name: "Passkeys", level: 1 })
  ).toBeVisible()
}

async function addPasskey(page: Page) {
  await page.getByLabel("Name", { exact: true }).fill("Work laptop")
  await page.keyboard.press("Enter")
  await expect(page.getByText("Work laptop is added.")).toBeFocused()
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Account" }).click()
  await page.getByRole("menuitem", { name: /sign out/i }).click()
  await page.getByRole("button", { name: "Sign out", exact: true }).click()
  await expect(page.getByText("You are signed out.")).toBeVisible()
}

test("a passkey is added, signs in, and stops after its removal", async ({
  page,
}) => {
  await plugInAuthenticator(page)
  await signInWithCode(page)
  await addPasskey(page)
  await signOut(page)

  const passkey = page.getByRole("button", { name: "Sign in with a passkey" })
  await passkey.click()
  await expect(page.getByRole("button", { name: "Account" })).toBeVisible()

  await page.getByRole("button", { name: "Account" }).click()
  await page.getByRole("menuitem", { name: "Passkeys" }).click()
  await page.getByRole("button", { name: "Remove Work laptop" }).click()
  await page.getByRole("button", { name: "Remove the passkey" }).click()
  await expect(page.getByText("Work laptop is removed.")).toBeFocused()

  await signOut(page)
  await passkey.click()
  await expect(page.getByRole("alert")).toContainText(
    "The server did not accept this passkey."
  )
})

test("the same authenticator gets no second passkey", async ({ page }) => {
  await plugInAuthenticator(page)
  await signInWithCode(page)
  await addPasskey(page)

  await page.getByLabel("Name", { exact: true }).fill("Again")
  await page.keyboard.press("Enter")

  await expect(page.getByRole("alert")).toContainText("already")
})

for (const theme of ["light", "dark"] as const) {
  test(`the failure and the question fit a narrow page · ${theme}`, async ({
    page,
  }) => {
    await plugInAuthenticator(page)
    await page.setViewportSize({ width: 320, height: 720 })
    await page.addInitScript(
      (value) => localStorage.setItem("theme", value),
      theme
    )
    await signInWithCode(page)
    await addPasskey(page)
    await page.route("**/v1/passkeys/registrations", (route) =>
      route.fulfill({
        status: 403,
        json: {
          code: "platform.auth.recent_sign_in_required",
          message: "Sign in again.",
          retryable: false,
          partial_effects: false,
        },
      })
    )
    await page.getByLabel("Name", { exact: true }).fill("Key")
    await page.keyboard.press("Enter")
    await expect(page.getByRole("button", { name: "Sign out…" })).toBeVisible()
    await expectAccessible(page)

    await page.getByRole("button", { name: "Remove Work laptop" }).click()
    await expect(
      page.getByRole("button", { name: "Keep the passkey" })
    ).toBeFocused()
    await expectAccessible(page)
  })
}

async function expectAccessible(page: Page) {
  // A dialog that still fades in has less contrast for 100 ms.
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map(({ finished }) => finished))
  )
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((violation) => violation.id)).toEqual([])
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    )
  ).toBeLessThanOrEqual(1)
}
