import { expect, test as base } from "@playwright/test"

/**
 * The test of every spec here. It fails when a page breaks the Content Security
 * Policy, because the browser only drops what the policy refuses.
 */
export const test = base.extend<{ policyViolations: string[] }>({
  policyViolations: [
    async ({ context }, use) => {
      const violations: string[] = []
      await context.exposeBinding(
        "reportPolicyViolation",
        (_source, violation: string) => violations.push(violation)
      )
      await context.addInitScript(() =>
        document.addEventListener("securitypolicyviolation", (event) => {
          const { effectiveDirective, blockedURI, sourceFile, lineNumber } =
            event
          const report = Reflect.get(window, "reportPolicyViolation") as (
            violation: string
          ) => void
          report(
            `${effectiveDirective} refused ${blockedURI} at ${sourceFile}:${lineNumber}`
          )
        })
      )
      await use(violations)
      expect(violations, "The page broke its security policy.").toEqual([])
    },
    { auto: true },
  ],
})

export { expect }
