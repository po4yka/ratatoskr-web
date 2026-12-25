# Release bundle and security headers

What this repository gives to the web server of a deployment: the static client as an attested artifact, and the headers of its pages. nginx in `ratatoskr-workspace` serves the bundle and forwards `/v1/` to Edge on one origin.

## The artifact

- Each commit on `main` that passes the gate publishes `ghcr.io/po4yka/ratatoskr-web:sha-<full commit SHA>` with the artifact type `application/vnd.ratatoskr.web-bundle.v1`. The job `release` of `.github/workflows/ci.yml` does it. A pull request builds and checks the bundle and publishes nothing.
- It holds three files: `web-bundle.tar.gz`, `SHA256SUMS` with the sum of the archive, and `sbom.spdx.json` with the packages in `dependencies`, from which the bundle is built.
- The archive holds the content of `dist/` at its root, sorted: regular files with the mode `0644` and folders with `0755`, all with the owner `0:0` and the time of the commit. nginx makes the `ETag` of a file from its time and size, and `index.html` can keep its size when only the names of the assets change. So the time has to survive the installation, or be that of the installation.
- A GitHub build-provenance attestation binds the digest to this repository, the commit and the signer `po4yka/ratatoskr-web/.github/workflows/ci.yml`.
- A published tag never moves. A second run for the same commit leaves it as it is.
- The build reads no environment variable. The client calls `/v1` on the origin that served it, so one bundle fits each host.

## The check

`npm run bundle` packs `dist/` into `release/` and reads the archive again. It writes `SHA256SUMS` only when nothing is wrong. It refuses an archive:

- without `index.html`, or whose `index.html` names no script;
- without a file that `index.html` names, which includes a file of another host;
- with a link or anything else that is not a file or a folder;
- with a source map, a path outside the archive, another mode or owner, or an entry without a time;
- whose entries are not sorted or not unique.

## The headers

- `deploy/nginx/security-headers.conf` holds only `add_header … always;` lines. nginx includes the file unchanged for the static pages, and `vite preview` reads the same file for the browser tests. The dev server sends none of them.
- The Content Security Policy allows scripts, styles, pictures, fonts and requests of this origin only. No inline script or style runs, and no page can frame the client.
- `Referrer-Policy` is `no-referrer`. A sign-in on a site does not need the referrer.
- `Permissions-Policy` keeps passkeys for this origin and turns off the camera, the microphone, the location, payments, USB and the capture of the screen.
- Each browser test fails when its page causes a `securitypolicyviolation` event. ESLint refuses a spec that does not use the `test` of `e2e/test.ts`.

Tests: `scripts/web-bundle.test.ts`, `scripts/security-headers.test.ts`, `src/components/theme-provider.test.tsx`, `e2e/security-headers.spec.ts`.
