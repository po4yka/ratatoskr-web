import type { BrowserContext } from "@playwright/test"

export const mockUrl = "http://127.0.0.1:4310"

/** A session of the mock Platform, as the browser holds it after a sign-in. */
export async function holdSession(
  context: BrowserContext,
  credential: "owner-credential" | "member-credential"
) {
  await context.addCookies([
    {
      name: "__Host-ratatoskr-session",
      value: credential,
      // Chromium accepts a `Secure` cookie on a loopback address, and
      // Playwright only with an `https` URL. A cookie knows no port.
      url: "https://127.0.0.1",
      secure: true,
      httpOnly: true,
      sameSite: "Strict",
    },
  ])
}
