# Developing Ratatoskr Web

> Status: Browser client under active implementation
> Last reviewed: 2026-12-23

The client has a typed Edge gateway, authenticated route shell, capability-driven views, a public
status route, and browser end-to-end coverage. The implementation plan records which archive
surfaces still use fixtures or remain unbuilt.

## Toolchain

| Part | Choice | Why it is this one |
|---|---|---|
| Language | TypeScript 6.0.3 | Not 7.0.2. See [The TypeScript ceiling](#the-typescript-ceiling) |
| UI | React 19.3 | |
| Components | shadcn/ui on the Base UI base, CLI 4.24 | ADR-0002 |
| Build | Vite 8.4 | |
| Styling | Tailwind CSS 4.3, via `@tailwindcss/vite` | No `tailwind.config.js`; the theme lives in `src/index.css` under `@theme inline` |
| Font | `@fontsource-variable/geist` | Self-hosted. A Google Fonts link would be a third-party request from a self-hosted deployment |
| Icons | `lucide-react` | The static default, imported by every generated component |
| Animated icons | itshover via `@itshover` registry, on `motion` 15 | The exception, where motion carries meaning. ADR-0003 |
| Design libraries | `thinking-orbs` 0.3, `liquid-gooey` 0.2 as npm packages; Canvas UI and AIcss vendored | ADR-0004. Canvas UI's licence is conditional on Ratatoskr not being sold |
| Lint | ESLint 10 with `typescript-eslint` 8 | |
| Format | Prettier 3.10 with `prettier-plugin-tailwindcss` | Source and configuration only. Prose is hand-wrapped and Prettier would reflow every document |
| Test | Vitest 5 with Testing Library and jsdom; Playwright with axe-core for the browser | |
| UI audit | `@shadscan/cli` 0.17 | Deterministic check for the UI fundamentals a shadcn app should have. In the gate |
| Agent audit | `shadcn/improve`, in `.agents/skills/` | Read-only advisor that writes plans. Not in the gate — see [Auditing](#auditing) |

## Getting started

```bash
npm ci --legacy-peer-deps
npm run dev
```

`npm ci` rather than `npm install`: it fails on a lockfile that disagrees with `package.json` instead
of quietly rewriting it, which is the only reason to commit a lockfile at all. The flag is there
because openapi-typescript@7.13.0 still declares its TypeScript peer as `^5.x` while this tree pins
~6.0.3, which typescript-eslint caps below 6.1.0; drop it when upstream widens the range.

### The gate

Every command CI runs, in the order it runs them:

```bash
npm ci --legacy-peer-deps
npm run api:check
npm run typecheck
npm run lint
npm run format:check
npm run test
npm run test:e2e
npm run build
npm run audit:ui -- --fail-under 79
```

This list and the one in `.github/workflows/ci.yml` are the same list, and the gate checks that they
are. If they drift, this file is the one that is wrong.

`npm audit --omit=dev --audit-level=high` runs after them. It asks about what a user actually
downloads; the build tooling is covered by Dependabot alerts.

## The design

`DESIGN.md` is the authority on the visual identity, and its values live in `src/index.css` mapped
onto shadcn's token names. Read it before building a view; read its Deviations section before
changing a colour.

Two gaps are open and named there: dark is not designed yet (it works, it is simply shadcn's
generated palette rather than one derived from this document), and the chart palette is grey.

## Auditing

Two audits, and they answer different questions. Neither replaces a review.

### shadscan — deterministic, in the gate

```bash
npm run audit:ui            # human report
npm run audit:ui:json       # machine-readable, for an agent or a diff
```

It reads the tree and reports missing UI fundamentals: error states without a wired retry, absent
document metadata, missing keyboard entry points, contrast and pointer-target risks. CI runs it with
`--fail-under 79`.

**That number is a ratchet, not a target.** It follows the score that the tree has reached, which
was 80 on 2026-12-23. The step fails on a regression, not on the views that do not exist yet. When
the score legitimately moves, move the number in the same commit and say which finding changed. The
move from 69 to 79 came with session boot: `async-action-pending-state` (the sign-in action names
its pending state conventionally and disables its trigger), `validation-wired-to-form` (native
validation runs instead of being suppressed), `personal-data-autocomplete-present` (the credential
field declares its autocomplete purpose), and `theme-provider-mounted-in-shell` restored after the
provider briefly left the composition root.

Two things it reports today are deliberate, and neither is a defect to fix:

- **`toast-provider-*` and `command-menu-*`** — waived until there is a user action to report and a
  search to open. shadscan's own remediation says not to mount unused infrastructure for the score,
  and that advice is correct here. Revisit when an action needs transient feedback, or when the
  client has enough destinations to search.
- **`social-preview-present`** — waived permanently. Every route except `/status` is behind
  authentication; there is no link preview to build, and an `og:image` is one more thing a third
  party gets to fetch. `index.html` says so in a comment and `public/robots.txt` says the same to
  crawlers.

One is a false negative:

- **`theme-hotkey-present`** — the shortcut exists. `src/components/theme-provider.tsx` binds `d`,
  ignores modifier chords and guards editable targets, which is exactly what the remediation asks
  for. shadscan does not find it there. Do not add a second handler to satisfy the detector.

One is a verified advisory that does not move the score:

- **`links-have-accessible-names`** — since navigation renders from the registry in
  `src/app/navigation.ts`, each link's text is a mapped `{entry.label}` and shadscan cannot verify
  the name statically. The labels are string constants and `nav-gating.test.tsx` asserts every
  entry by role and accessible name; verified no-change rather than rewritten for the analyzer.

It can also check a rendered page — `npx shadscan --check-ui http://localhost:5173` — which is where
contrast, pointer-target size, and mobile overflow stop being advisory. The accessibility checklist
records the rendered `/status` and owner-route measurements; Playwright covers the same route matrix
in both themes and at desktop and 320-pixel widths.

### Project skills — advisory, not in the gate

Ten are installed, all MIT, pinned in `skills-lock.json`: six on design and motion from
[emilkowalski/skills](https://github.com/emilkowalski/skills), two on engineering from
[addyosmani/agent-skills](https://github.com/addyosmani/agent-skills), `stop-slop` for prose, and
`improve`. [docs/UI_COMPONENTS.md](docs/UI_COMPONENTS.md#project-skills) lists what each is for, which
ones were rejected and why, and the rule that this repository's own constraints win when a skill
disagrees.

Three worth knowing before you build a view: `animate` for building motion in the order the decisions
matter, `apple-design` §15 for typography on the reader view, and `frontend-ui-engineering` for the
loading, empty and error states this repository requires with every view rather than after it.

Restore them in a fresh clone with:

```bash
npx skills experimental_install
```

### improve — advisory, not in the gate

Installed as a project skill in `.agents/skills/improve/`, pinned by `skills-lock.json`, and linked
into `.claude/skills/`. Restore it with `npx skills experimental_install`.

```
/improve            audit, then plans in plans/
/improve branch     scoped to what this branch changes
/improve security   one category
```

It is read-only on source and never implements anything; the plan is what it produces. Use it before
a large change, or before a pull request with `/improve branch`. Its plans are plain markdown and are
meant to be reviewed, not executed unread.

Nothing here runs it automatically. An advisor whose output nobody reads is worse than no advisor,
and a judgement-based audit in a required check would block a merge on an opinion.

## Adding an icon

`lucide-react` is the default and needs no ceremony: import it. For an animated one:

```bash
npm run ui:add -- @itshover/refresh-icon
```

The `@itshover` registry is already in `components.json`, so the namespaced form works. The icon and
`types.ts` land in `src/components/ui/`, and `motion` is already a dependency.

Render it through `AnimatedIcon`, never directly — the generated component drops every prop except
`size`, `color`, `strokeWidth` and `className`, so accessibility attributes cannot reach it.
[docs/UI_COMPONENTS.md](docs/UI_COMPONENTS.md#icons) has the rules and ADR-0003 has the reasoning.

Reduced motion is handled in two places and neither is optional:

- `MotionConfig reducedMotion="user"` in `src/main.tsx`, for declarative `motion` components;
- a CSS block in `src/index.css` scoped to `[data-animated-icon]`, for the imperative `animate()`
  these icons use, which `MotionConfig` does not reach. That gap was measured;
  `src/components/animated-icon.test.tsx` is the measurement.

## Adding a component from the other registries

```bash
npm run ui:add -- @canvas-ui/ripple-react     # Canvas UI, a shadcn registry
npm run ui:add:aicss -- thinking-state        # AIcss, its own JSON API
```

Both write into generated directories — `src/components/canvasui/` and `src/components/aicss/` —
that follow the same never-hand-edit rule as `src/components/ui/`. `src/components/ui/NOTICE.md`
records what is vendored and under which licence.

Every AIcss component is rendered through `AicssBlock`: they ship without reduced-motion handling and
without live-region semantics, and `src/components/aicss-block.tsx` supplies both.
[docs/UI_COMPONENTS.md](docs/UI_COMPONENTS.md#design-libraries) has the rules and ADR-0004 the
reasoning.

One condition worth knowing before you extend the Canvas UI directory: it is MIT + Commons Clause,
vendored on the basis that Ratatoskr is not sold and not offered as a paid service. That is a fact
about today. If it changes, that directory comes out first.

## Adding a shadcn component

```bash
npm run ui:add -- button dialog
```

The CLI writes into `src/components/ui/`. That directory is generated, not authored:

- do not hand-edit a file in it to satisfy a linter — the next `shadcn add` of that component
  overwrites the edit and the problem returns with nothing to show for it;
- to change how a component behaves, compose around it or copy it out to `src/components/`;
- the base is Base UI and cannot be mixed. A snippet from the internet written against Radix will not
  work here, and neither will one written against React Aria;
- `components.json` records `style`, `baseColor` and `cssVariables`. The shadcn docs state that
  `baseColor` and `cssVariables` cannot be changed after initialization; changing them means
  deleting and re-installing every component.

`eslint.config.js` turns `react-refresh/only-export-components` off for that directory alone. shadcn
components export a `cva` variants object beside the component, which the rule rejects — shadcn's own
generated button fails shadcn's own generated ESLint config on a clean install. The rule stays on
everywhere a person actually writes a component.

## The TypeScript ceiling

The repository is on TypeScript 6.0.3 while 7.1.2 is the latest release (2026-12-23). This is
deliberate and measured, not neglect:

```
typescript-eslint@8.77.0  peerDependencies.typescript  >=4.8.4 <6.1.0
```

No published `typescript-eslint` supports TypeScript 7. Taking 7 means giving up type-aware linting,
which is the strongest check in this list. shadcn's own Vite scaffold pins `typescript: ~6` for the
same reason.

Re-check when `typescript-eslint` publishes a release whose peer range admits 7.x, and raise both in
one commit.

## Dependency overrides

`package.json` cannot hold comments, so the reason for each entry under `overrides` is here. Both are
there for a security advisory against a version that `@shadscan/cli` 0.17.0 pins exactly. 0.17.0 was
the latest release on 2026-12-01. Neither entry resolves a peer conflict.

| Override | Pinned by `@shadscan/cli` 0.17.0 | Advisory |
|---|---|---|
| `zod` `^4.6.7` | `zod` `4.1.13` | [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5), high: `zod` before 4.6.6 |
| `cross-spawn` `^7.1.2` | `cross-spawn` `7.0.6` | [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), critical on Windows: `cross-spawn` 7.0.0 up to, not including, 7.1.0 |

Without the `zod` entry, npm installs `zod` 4.1.13 for `@shadscan/cli`, and `npm audit` reports it.
A resolve from an empty lockfile puts that version at the root of `node_modules`. The other
dependents (`shadcn`, `@shadcn/registry`, `@modelcontextprotocol/core`,
`@modelcontextprotocol/server`, `eslint-plugin-react-hooks` and the `zod-validation-error` peer)
declare ranges that already admit the fixed release.

The `cross-spawn` floor is 7.1.2, although the advisory in the table stops at 7.1.0. 7.1.1 fixes a
second Windows command injection, [GHSA-w3gc-668g-rf8f](https://github.com/moxystudio/node-cross-spawn/security/advisories/GHSA-w3gc-668g-rf8f),
which `npm audit` did not report on 2026-12-01. 7.1.2 repairs a regression, present since 7.1.0, in
how Windows batch files found in `PATH` run. `eslint` and `execa` also depend on `cross-spawn`,
through ranges that admit 7.1.2.

Both packages are development dependencies, so `npm audit --omit=dev` in the gate does not see them.
Run a plain `npm audit` to check these entries. An override forces a version that `@shadscan/cli`
does not declare, and `npm run audit:ui` is the check that it still runs. When a `@shadscan/cli`
release no longer pins an affected version, remove that entry, regenerate the lockfile and run
`npm audit`.

## Code size limits

`eslint.config.js` carries them, at severity `error` and not `warn`: `npm run lint` is a bare
`eslint .` with no `--max-warnings`, and that command exits 0 on a warning, so a size rule set to
`warn` would be a gate that never closes. The numbers are 200 lines in a file, 120 lines in a
function, cyclomatic complexity 8, and 2 parameters. Blank lines and comments do not count.

Each number is the worst case in hand-written code on the day it was written, so the gate fails on a
regression and not on work that has not been done yet. `src/components/theme-provider.tsx` sets three
of the four: 184 code lines in the file, 115 in `ThemeProvider`, complexity 7 in its keydown handler.
The generator-owned directories — `src/components/ui`, `src/components/canvasui`,
`src/components/aicss` — are exempt from all four, for the reason the config records beside them.

Take the exception at the site, as `// eslint-disable-next-line <rule> -- <reason>`, and never by
raising a number here: a raised number applies to code nobody has written yet.
`ratatoskr-workspace/docs/QUALITY_GATES.md` records each measurement and the command behind it.

## Workflow

1. Keep the fetch gateway, refresh, and error normalization in the one place that has them.
2. Generate API types from the pinned contract; a drift fails the build.
3. Build loading, empty, error, partial, and unauthorized states with every view, not after it.
4. Query by role and accessible name in tests. A control that exists only as a styled `div` passes a
   snapshot and fails a user.
5. Test browser behavior against the local mock Platform. The workspace owns the separate Compose
   smoke because it coordinates compatible Contracts, Platform, and Web revisions. Neither suite
   targets a live deployment.

No provider token, real archive fixture, or production endpoint is ever required to run this
repository.

## What a clone needs before you plan a change

A change is planned with OpenSpec, which is a CLI a clone installs for itself. Use the version
`.github/workflows/openspec.yml` pins, so your terminal and the gate answer the same:

```bash
npm install --global @fission-ai/openspec@1.10.0
```

Cross-repository behaviour lives in a store, and registering one is per-machine state that no
repository can turn on for you — the same kind of step as `git config core.hooksPath .githooks`:

```bash
git clone git@github.com:po4yka/ratatoskr-workspace.git <path>
openspec store register <path> --id ratatoskr-workspace
```

`openspec doctor` reports whether both are in place.
