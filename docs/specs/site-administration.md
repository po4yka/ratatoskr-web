# Site administration

How the owner manages sites on `/sites`: the registry, the approval of a manifest, the publications and the releases. The page needs the capability `sites.manage`. The behaviour that several repositories share is in `docs/specs/site-manifest.md`, `docs/specs/site-publications.md` and `docs/specs/site-route-classes.md` of `ratatoskr-workspace`.

## Registry

- The page lists every site of `GET /v1/sites` with its state: not approved, approved or withdrawn.
- It says when a site has no manifest and when the active manifest is not the approved one. That manifest waits for approval.

## Approval

- The page of a site shows the active manifest: the GitHub repository with its numeric id, the hostname, the publications, the digest, and the public and owner capabilities.
- Approve sends `POST /v1/sites/{site}/manifest/approval` with the `manifest_sha256` that the page loaded. A manifest without a GitHub repository cannot be approved.
- When a newer manifest became active meanwhile, the page asks the owner to examine that one first.
- Withdraw asks first and then sends `DELETE /v1/sites/{site}/manifest/approval`.

## Publications

- The page has one editor for each publication that the active manifest names. Save sends the whole selection with `PUT /v1/sites/{site}/publications/{publication}`: the vault connection, the included and excluded folders, the included tags, the mode, the release mode and the added frontmatter fields.
- The editor shows the frontmatter fields that are always published. The request carries only the added ones.
- A stored publication shows its state, `active` or `suspended`. For a suspended one, the editor says that selecting a vault connection and saving makes it active again.

## Releases

- The history marks the current release and lists each failed build with its code. `sites.slug_collision` says that two files have the same slug.
- A site without a release sends no build request until the owner selects "Build the first release". The request is `POST /v1/sites/{site}/releases` with an `Idempotency-Key`.
- While the site is not approved, the build button is disabled and the page says "Approve the site before the first release."

Tests: `src/features/sites/SiteRegistry.test.tsx`, `src/features/sites/PublicationEditor.test.tsx`, `src/features/sites/ReleaseHistory.test.tsx`, `e2e/site-bundle-approval.spec.ts`.
