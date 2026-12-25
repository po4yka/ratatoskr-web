import { describe, expect, it } from "vitest"
import {
  createFixtureGitVaultSource,
  fixtureGitVaultSnapshot,
} from "@/features/git-vault/git-vault-source"

describe("Git Vault fixture source", () => {
  it("keeps the fixture projection integration-pending", async () => {
    const snapshot = await createFixtureGitVaultSource().read()

    expect(snapshot.integration).toBe("fixture")
    expect(snapshot.mirrors).toHaveLength(2)
  })

  it("preserves supplied mirror snapshots and drill facts", () => {
    const [passing, failing] = fixtureGitVaultSnapshot.mirrors

    expect(passing.snapshots[0]?.manifestDigest).toBe("sha256:5d11b3b68dfe9a80")
    expect(passing.restoreDrill?.outcome).toBe("passed")
    expect(failing.restoreDrill).toMatchObject({
      outcome: "failed",
      durationMs: 9000,
    })
  })
})
