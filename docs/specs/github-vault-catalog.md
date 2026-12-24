# GitHub catalog and Git Vault

The pages `/github` and `/vault`: repositories, mirrors, snapshots and restore evidence. Both work on fixture data today.

## Availability

- `/github` needs the capability `github.catalog` and `/vault` needs `vault.git`. Without it, the page explains that the deployment does not offer it and shows no controls. See [capability-gating.md](capability-gating.md).
- The Edge contract has no route for either page. They show fixed fixture data, say that the live integration is pending, and send no request. Planned: the live data.

## Connecting GitHub

- A labelled form takes a personal access token. An empty token gives an error and sends nothing. A valid one makes one connection request, and the page shows the result without the token.
- The token is never shown or logged, and the form is cleared when the request is sent.
- When the source gives a provider authorization URL (PKCE), the page offers a link to exactly that URL.

## Repositories

- Each repository shows its metadata and its state: `starred`, `tracked` or `ignored`.
- The detail page shows an analysis only when the source has one. Otherwise it says that there is none.
- A change of the tracked or starred state asks first, in a dialog that names the repository and the consequence. Only the confirmation sends the change, exactly once. Closing the dialog sends nothing.

## Git Vault

- Each mirror shows its health and its snapshots, with the exact manifest digest of each snapshot.
- Restore evidence shows only what the drill reported: passed or failed, the start and end times, and the duration.
- The page calls a restore verified only when the drill passed. A failed drill is named as a failure, and nothing is called verified.

Tests: `src/features/github-vault/github-catalog-page.test.tsx`, `src/features/github-vault/git-vault-page.test.tsx`, `src/features/github-vault/github-vault-source.test.ts`, `src/app/github-route.test.tsx`.
