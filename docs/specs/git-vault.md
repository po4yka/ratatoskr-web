# Git Vault

The page `/vault`: mirrors, snapshots and restore evidence. It works on fixture data today.

## Availability

- `/vault` needs the capability `vault.git`, which Platform does not send. So no deployment shows the page today, and a direct link explains that the deployment does not offer it. See [capability-gating.md](capability-gating.md).
- It shows fixed fixture data, says that the live integration is pending, and sends no request. Planned: the live data.

## Mirrors

- Each mirror shows its health and its snapshots, with the exact manifest digest of each snapshot.
- Restore evidence shows only what the drill reported: passed or failed, the start and end times, and the duration.
- The page calls a restore verified only when the drill passed. A failed drill is named as a failure, and nothing is called verified.

Tests: `src/features/git-vault/git-vault-page.test.tsx`, `src/features/git-vault/git-vault-source.test.ts`.
