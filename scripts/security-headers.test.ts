import { describe, expect, it } from "vitest"
import { parseSecurityHeaders, securityHeaders } from "./security-headers"

function directives(): Record<string, string> {
  const { "Content-Security-Policy": policy } = securityHeaders()
  return Object.fromEntries(
    policy.split("; ").map((directive) => {
      const [name, ...sources] = directive.split(" ")
      return [name, sources.join(" ")]
    })
  )
}

describe("the security headers", () => {
  it("allow only this origin and no inline code or style", () => {
    const { "default-src": fallback, ...others } = directives()
    expect(fallback).toBe("'none'")
    expect(new Set(Object.values(others))).toEqual(
      new Set(["'self'", "'none'"])
    )
  })

  it("let no page frame the client", () => {
    expect(directives()["frame-ancestors"]).toBe("'none'")
    expect(securityHeaders()["X-Frame-Options"]).toBe("DENY")
  })

  it("keep passkeys for this origin", () => {
    const policy = securityHeaders()["Permissions-Policy"]
    expect(policy).toContain("publickey-credentials-create=(self)")
    expect(policy).toContain("publickey-credentials-get=(self)")
  })

  it.each([
    'add_header X-Frame-Options "DENY";',
    'add_header X-Frame-Options "$frame" always;',
    "server_tokens off;",
    'add_header A "1" always;\nadd_header A "2" always;',
  ])("refuse a file with another line: %s", (text) => {
    expect(() => parseSecurityHeaders(text)).toThrow()
  })
})
