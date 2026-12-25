export type MirrorHealth = "healthy" | "degraded" | "failed"
export type DrillOutcome = "passed" | "failed"

export interface RestoreDrill {
  readonly completedAt: string
  readonly durationMs: number
  readonly outcome: DrillOutcome
  readonly startedAt: string
}

export interface VaultSnapshot {
  readonly createdAt: string
  readonly id: string
  readonly manifestDigest: string
}

export interface VaultMirror {
  readonly health: MirrorHealth
  readonly id: string
  readonly lastMirroredAt: string
  readonly repositoryName: string
  readonly restoreDrill?: RestoreDrill
  readonly snapshots: readonly VaultSnapshot[]
}

export interface GitVaultSnapshot {
  readonly integration: "fixture"
  readonly mirrors: readonly VaultMirror[]
}

export interface GitVaultSource {
  read(): Promise<GitVaultSnapshot>
}

export const fixtureGitVaultSnapshot: GitVaultSnapshot = {
  integration: "fixture",
  mirrors: [
    {
      id: "mirror-ratatoskr-web",
      repositoryName: "ratatoskr/ratatoskr-web",
      health: "healthy",
      lastMirroredAt: "2026-08-27T06:02:00Z",
      snapshots: [
        {
          id: "snapshot-web-20260827",
          createdAt: "2026-08-27T06:02:00Z",
          manifestDigest: "sha256:5d11b3b68dfe9a80",
        },
      ],
      restoreDrill: {
        outcome: "passed",
        startedAt: "2026-08-27T06:10:00Z",
        completedAt: "2026-08-27T06:11:14Z",
        durationMs: 74000,
      },
    },
    {
      id: "mirror-archive-fixtures",
      repositoryName: "ratatoskr/archive-fixtures",
      health: "degraded",
      lastMirroredAt: "2026-08-26T20:31:00Z",
      snapshots: [
        {
          id: "snapshot-fixtures-20260826",
          createdAt: "2026-08-26T20:31:00Z",
          manifestDigest: "sha256:aa017f7e35d6b8ce",
        },
      ],
      restoreDrill: {
        outcome: "failed",
        startedAt: "2026-08-26T20:40:00Z",
        completedAt: "2026-08-26T20:40:09Z",
        durationMs: 9000,
      },
    },
  ],
}

export function createFixtureGitVaultSource(
  initial: GitVaultSnapshot = fixtureGitVaultSnapshot
): GitVaultSource {
  return {
    async read() {
      return initial
    },
  }
}

export const fixtureGitVaultSource = createFixtureGitVaultSource()
