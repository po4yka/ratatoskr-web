# Git Vault

The pages `/vault` and `/vault/<mirror>`: the mirrors of the user, their snapshots, the restore drills and the space of Vault. The meaning of each member is in the read routes of [`ratatoskr-vault`](https://github.com/po4yka/ratatoskr-vault/blob/main/docs/specs/read-routes.md).

## Availability

- The pages are there when `services` of the capability document has a section `vault`. See [capability-gating.md](capability-gating.md).
- They read `GET /v1/vault/overview`, `/v1/vault/mirrors`, `/v1/vault/mirrors/{id}`, `/v1/vault/mirrors/{id}/snapshots` and `/v1/vault/drills`. No route changes anything, so the pages have no control that does.
- After a `502` or a `503` a part says that Git Vault does not answer now, after a `504` that the server did not answer in time. Both offer a retry. Each part loads and fails alone.

## The age of a backup

- The last backup is the time of `last_verified_snapshot`: the newest kept snapshot whose last check passed.
- Without one, the page says that there is no backup yet, also when the mirror was fetched today.
- The time of the last fetch is only on the page of the mirror. It is named as a fetch, next to a sentence that a fetch alone is not a backup.

## A mirror

- The list shows the name, the last backup and the state. A wiki is named as the wiki of its repository. A mirror without `full_name` is a repository without a name.
- A `failure_code` is one plain sentence. An unknown code gives a general sentence with the code in brackets.
- A mirror with the level `none` is kept and no longer updated. The page says this instead of the state and of an old `failure_code`, and does not call it a problem. When Vault deletes the mirror, the page shows the state `deleting` or `deleted` again.
- The page of a mirror also shows the last check, the last restore drill, the last copy in S3 with the time it was read back, what the policy asks for, the size, and a link to the repository in the catalog when the mirror names one.
- An unknown state, level, cadence, outcome or source is shown as it is.
- A mirror that does not exist and one of another user give the same page: no such mirror.

## Snapshots and drills

- Each snapshot shows its time, state, size, check, copy in S3 and drill. A missing one is named as missing.
- Each pin is a sentence. For `replaced_history` it says that the history of the repository was replaced, that Vault protects the older copy, and that only the operator can release it.
- A drill says whether the restore worked, from which bytes, and how many branches and tags came back. A failed drill gives its reason. An unknown reason is shown with its own words.

## Overview

- The mirrors of the user by state. A state without a mirror is left out.
- The used space of mirrors and of snapshots against the configured limit. `budget_bytes: null` means that no limit is configured. The page says that the space is that of all users together.

Tests: `src/features/git-vault/vault-page.test.tsx`, `src/features/git-vault/mirror-page.test.tsx`, `e2e/git-vault.spec.ts`.
