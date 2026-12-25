# Web threat model

## Assets

The session, the archive content rendered in the browser, search and note text, the
Platform endpoint, connected provider account state, and the integrity of the shipped bundle.

## Threats and controls

- **Credential theft by script:** the credential is in an `HttpOnly` cookie (ADR-0013), so a script can
  act as the user only while the page is open. One refresh path, a
  [strict CSP](specs/release-bundle.md#the-headers), no `eval`, no remote code, and a revocation at the
  server.
- **Forged request with the cookie:** `SameSite=Strict`, a request header that another origin cannot
  send, and the exact `Origin`, which Platform checks. The gateway sets the header on every unsafe
  request.
- **A sign-out that did not happen:** only the server can end the session. The client never shows a
  signed-out page before the server has confirmed it, and it runs no refresh beside a sign-out.
- **Untrusted archive content:** the archive holds attacker-authored pages, posts, and repository
  metadata. Escape and sanitize before rendering, never inject raw HTML, never trust a URL scheme,
  and isolate any embedded content.
- **Privilege confusion:** presentation is never enforcement. A hidden control is not a permission,
  and every action is authorized server-side.
- **Capability spoofing by failure:** a 404 or a timeout never grants or removes a capability, so a
  degraded backend cannot silently change what the client believes it may do.
- **Data leak to third parties:** no third-party analytics, font, error-reporting, or tag host. A
  self-hosted deployment that calls out is a leak regardless of intent.
- **Telemetry leak:** no URL, query string, note text, or search text in logs, telemetry, or a
  diagnostics export; tokens and credentialed endpoints redacted.
- **Destructive-action surprise:** name the object and consequence, require confirmation, check
  capability, carry an idempotency key, and never make it the default focus.
- **File upload:** the client sends one PDF, in chunks and only through the gateway, after its size and
  its first bytes are checked. These checks save a useless request; Platform checks the size, the digest
  and the type again and decides. The client never renders the file, never stores it, and never sends or
  logs its name.
- **Supply-chain attack:** lockfile, reviewed dependencies, pinned actions, audited builds, and a
  dependency budget — every dependency here ships to a browser.
- **Deep-link abuse:** a deep link names a record and carries no token; an unauthenticated one
  resolves through normal authentication rather than granting a view.

Re-review before adding a service worker, offline storage of archive content, the upload of
another kind of file, embedded third-party media, an OAuth flow inside the browser, or any remote configuration.
