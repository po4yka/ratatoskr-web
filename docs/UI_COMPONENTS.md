# UI components, design skills and audits

> Last reviewed: 2026-12-23

This file holds the detailed UI rules that `AGENTS.md` points to. Read it before you add or change a
component, an icon, an animation or a style, and before you install a skill or act on an audit
finding. `DESIGN.md` is the authority on the palette, the type scale and the shape. `DEVELOPMENT.md`
holds the install commands with their background, and the waivers of the UI audit.

## Vendored directories

Three directories under `src/components/` are written by a generator:

| Directory | Written by | Licence |
|---|---|---|
| `ui/` | `npm run ui:add -- <name>`, and `npm run ui:add -- @itshover/<name>-icon` | MIT, and Apache-2.0 for itshover |
| `canvasui/` | `npm run ui:add -- @canvas-ui/<name>-react` | MIT + Commons Clause |
| `aicss/` | `npm run ui:add:aicss -- <slug>` | none stated |

- Do not hand-edit a file there, also not to satisfy a linter or a type error. The next run of the
  generator overwrites the edit, the problem returns, and the diff that fixed it is gone.
- To change behaviour, compose around the component, or copy it to `src/components/` under a new name
  and own it from there.
- Do not hand-write a file into these directories, and do not add a `@base-ui/react` primitive to
  `package.json` by hand. The CLI resolves the dependency set for the component and the base together.
- `eslint.config.js` turns `react-refresh/only-export-components`, `no-empty` and the size limits off
  for these directories alone. shadcn components export a `cva` variants object beside the component,
  so shadcn's own button fails shadcn's own ESLint config on a clean install. That is not a defect in
  this tree.
- `src/components/ui/NOTICE.md` records the sources and the licences.

## shadcn/ui on Base UI

`components.json` records the base as `"style": "base-nova"`. shadcn is not an imported library: the
CLI copies source into this repository. See [ADR-0002](adr/0002-shadcn-base-ui.md).

- **The base is Base UI, and it cannot be mixed.** shadcn generates a component against exactly one
  of Base UI, Radix or React Aria. Most published shadcn material uses Radix, which was the only base
  until 2026, so a copied snippet imports `@radix-ui/react-*` and does not work here. The import to
  expect is `@base-ui/react`.
- Check the Base UI documentation for a component before you write against it. Do not infer its API
  from a Radix example.
- If a component seems to need a Radix primitive, use the Base UI equivalent. Do not add a second
  base to `package.json`.
- Do not edit `style`, `tailwind.baseColor` (`neutral`) or `tailwind.cssVariables` (`true`) in
  `components.json` to make one component look different. The shadcn documentation states that
  `baseColor` and `cssVariables` cannot change after initialization; a change means that every
  component is deleted and installed again.

## Styling

- Tailwind CSS 4 has no `tailwind.config.js` here. The theme is in `src/index.css` under
  `@theme inline`, with the CSS variables under `:root` and `.dark`. Edit that file for a theme change.
- Use the semantic tokens (`bg-background`, `text-muted-foreground`, `border-border`), not raw palette
  classes. A raw `bg-neutral-900` is invisible in one of the two themes, and no test catches it. The
  tokens carry the values of `DESIGN.md` under shadcn's names, so an installed component inherits them.
- Use the type scale: `text-caption`, `text-body`, `text-body-lg`, `text-subheading`,
  `text-heading-sm`, `text-heading`, `text-heading-lg`, `text-display`. Each carries its line height
  and tracking, so do not set `text-sm` with a `leading-*` beside it.
- Use two radii: `rounded-lg` (18px) on anything interactive and `rounded-xl` (24px) on containers.
  There are no square corners.
- The reader view breaks the density scale on purpose: `text-body-lg` at least, with the measure
  capped near 70 characters. Everywhere else, use `text-body`.
- Compose classes with `cn()` from `@/lib/utils`. Hand-made concatenation defeats `tailwind-merge`,
  and the override loses without a message.
- The font is self-hosted through `@fontsource-variable/geist`. Do not add a Google Fonts link, a CDN
  stylesheet or another third-party host: a request from this client to a third party is a data leak.

## Icons

`lucide-react` is the default. Every generated component imports it, it is static, and it costs only
the icons in use. [itshover](https://github.com/itshover/itshover) is the exception, for a place where
motion carries something: feedback on an action, a state that changed, an affordance worth pointing
at. Do not use it as decoration on a page that is only read. See [ADR-0003](adr/0003-icons.md).

Render an itshover icon through the wrapper, and never import it straight into a view:

```tsx
import { AnimatedIcon } from "@/components/animated-icon"
import RefreshIcon from "@/components/ui/refresh-icon"

<AnimatedIcon icon={RefreshIcon} size={16} data-icon="inline-start" />   // decorative
<AnimatedIcon icon={RefreshIcon} label="Refresh" />                      // carries meaning
```

The generated component keeps `size`, `color`, `strokeWidth` and `className` and drops every other
prop, so `aria-hidden`, `aria-label`, `role` and `data-*` cannot reach the `svg`. `AnimatedIcon` is the
element that carries them.

- **Decorative by default.** Without `label` the icon is `aria-hidden`. Pass `label` only when the
  icon alone conveys the meaning. An icon beside the word "Retry" is decorative, and a name there is
  read twice.
- **Set `data-icon="inline-start"` on an icon inside a `Button`.** The shadcn Button takes its inline
  spacing from that attribute, and shadscan checks it.
- **The motion is never the only feedback.** These icons animate on hover, so a keyboard user does not
  see it.
- **Do not add a reduced-motion check at a call site.** Two places handle it already:
  `MotionConfig reducedMotion="user"` in `src/main.tsx` for declarative motion, and a CSS block in
  `src/index.css` scoped to `[data-animated-icon]` for the imperative `animate()` that these icons use.
  `MotionConfig` does not reach that second path; `src/components/animated-icon.test.tsx` measures it.
- Do not mix an itshover icon and a lucide icon in one row or control group. The stroke and the grid
  differ, and it reads as a mistake.
- Do not choose an animated icon only because itshover has one. lucide is smaller and already there.
- Do not add a second animation library. `motion` is here for these icons, and it costs about as much
  as React and React DOM together.

## Design libraries

[ADR-0004](adr/0004-design-libraries.md) has the reasoning for all four.

| Library | How to reach it | Wrapper |
|---|---|---|
| `thinking-orbs` | `import { ThinkingOrb } from "thinking-orbs"` | none |
| `liquid-gooey` | `import { Liquid } from "liquid-gooey"`, then `Liquid.Item` | none |
| Canvas UI | `npm run ui:add -- @canvas-ui/<name>-react` | none |
| AIcss | `npm run ui:add:aicss -- <slug>` | always `AicssBlock` |

### Licence conditions

Canvas UI is MIT + **Commons Clause**. The clause withdraws the right to **Sell**: to charge for the
software, or for a product or service whose value derives substantially from it. The source is
vendored on the basis that Ratatoskr is not sold and is not offered as a paid or hosted service. That
is a fact about today, not a property of the code. If Ratatoskr is ever sold, offered as a paid or
hosted service, or bundled into something that is, `src/components/canvasui/` has to be removed first.
If a task moves in that direction, stop and say so.

AIcss states no licence at all. What is vendored from it stays small and in one directory, so that it
can be identified and removed. Do not add to it without the owner's approval.

### AIcss goes through `AicssBlock`

```tsx
import { AicssBlock } from "@/components/aicss-block"
import { ThinkingState } from "@/components/aicss/ThinkingState"

<AicssBlock status>
  <ThinkingState />
</AicssBlock>
```

The components arrive without two things that this repository requires, and the wrapper supplies both:

- **Reduced motion.** Their CSS runs `animation: … infinite` with no media query. `AicssBlock` sets
  `data-vendored-motion`, which the backstop in `src/index.css` targets.
- **Live-region semantics.** `status` adds `role="status"`. Mount the region before the message
  changes, because a live region announces a change and not its initial content. Leave `status` off for
  a table or a code block, which are read on demand.

The third gap is yours when you adopt a component. They hard-code hex colours, and the dark block of
`ThinkingState` is a copy of its light one, so it has no dark mode. Copy the component out of
`src/components/aicss/` and rewrite its module CSS against the theme tokens.

### The two npm packages

- No product code imports them yet, on purpose. `src/test/design-libraries.test.tsx` mounts both so
  that the dependency cannot break unnoticed. Keep that test, also when you remove the last usage.
- `liquid-gooey` is `0.2`, so its API is not settled. It declares the `LiquidItem` type without
  exporting the component; use `Liquid.Item`.
- The filter of `liquid-gooey` runs on a silhouette layer, and the content stays real DOM. Do not put
  content into the filtered layer. The test asserts that boundary.
- `thinking-orbs` reads the theme from the `.dark` class on the tree. Do not add a theme prop.

### Where each one may be used

This client reads an archive. It is not a chat surface, and most of these libraries were designed for
one.

- `thinking-orbs`: the `Analysing` phase of a long operation. Not page furniture.
- `liquid-gooey`: one tab indicator or one merging menu. Not a house style.
- AIcss: `streaming-text`, `task-list` or `code-block`, if summary output ever streams. Its `orbs` and
  `thinking-state` overlap `thinking-orbs`, so pick one.
- Canvas UI: decoration on `/status` or the login page at most, and never under content. Anything
  drawn into a canvas is not in the DOM, so nobody can select it, find it with in-page search, or read
  it with a screen reader.

## Motion

These rules win over every skill and every library:

- Motion is never the only feedback for an interaction.
- An animation never carries information that is unavailable without it.
- Reduced motion is honoured: `MotionConfig` for declarative motion, the CSS backstop for vendored
  motion.
- Keyboard operability, visible focus and contrast are not traded against feel.

## Project skills

`skills-lock.json` pins ten skills, all MIT. They are vendored as files under `.agents/skills/` and
linked into `.claude/skills/`, so that all three assistants read one copy; nothing of this set belongs
under `.opencode/skills/`. Restore them with `npx skills experimental_install`.

| Skill | Use it for |
|---|---|
| `emil-design-eng` | Component design and polish; the others in this group derive from it |
| `apple-design` | Interruptibility, springs, materials, reduced motion (§14) and typography (§15) |
| `animate` | Building one animation, in the order in which the decisions matter |
| `review-animations` | Checking motion against ten standards |
| `find-animation-opportunities` | Surveying what could animate, and what should not |
| `animation-vocabulary` | Naming an effect that someone described |
| `frontend-ui-engineering` | Component architecture, WCAG 2.1 AA, loading and transition states |
| `performance-optimization` | Core Web Vitals, a performance budget, and finding what is slow |
| `stop-slop` | Prose in the documentation |
| `improve` | The advisory audit; see [Audits](#audits) |

The sources are [emilkowalski/skills](https://github.com/emilkowalski/skills) for the first six,
[addyosmani/agent-skills](https://github.com/addyosmani/agent-skills),
[hardikpandya/stop-slop](https://github.com/hardikpandya/stop-slop) and
[shadcn/improve](https://github.com/shadcn/improve).

- When a skill disagrees with `AGENTS.md` or with [Motion](#motion), the repository rule wins.
- `apple-design` §15 (optical sizing, tracking, leading) applies most to the reader view.
- Reader performance is a requirement of [ARCHITECTURE section 15](ARCHITECTURE.md#15-performance-architecture).
  Measure before and after a change that `performance-optimization` suggests.
- `review-animations` and `find-animation-opportunities` do not run on their own. Do not run
  `review-animations` over motion that you wrote in the same turn and call it approved.
- The `openspec-*` skills are a separate family. The `openspec` tool generates one copy per assistant:
  `.agents/skills/`, `.claude/skills/` with `.claude/commands/opsx/`, and `.opencode/skills/` with
  `.opencode/commands/`. Do not hand-edit or de-duplicate them; run the tool again.

### Skills that were left out

The reasons are here so that the decision is not made again:

| Skill or server | Reason |
|---|---|
| `animate-expo` | React Native and Expo; not this client |
| `pick-ui-library` | It reopens ADR-0002, ADR-0003 and ADR-0004 |
| `improve-animations` | The same shape as `improve`. Use `improve` and say that the audit is about motion |
| `ask-sonner` | Toasts are waived. Install it in the commit that adds Sonner |
| `prototype` | It writes throwaway code into the tree. Ask the owner before you add it |
| `Jpisnice/shadcn-ui-mcp-server` | It does not state which base its data describes, so it can return Radix APIs with confidence. Verify the base before you install it |
| `mattpocock/skills` | Most of its skills are already in the environment, and a second copy has to be kept in step |
| `pbakaus/impeccable` | A second design language beside the two that are installed and agree |

## Audits

The two audits are not interchangeable. shadscan answers a question that has one right answer, and it
blocks the merge. `improve` answers a question that has several, and it blocks nothing.

### shadscan

`npm run audit:ui` prints a report, and `npm run audit:ui:json` prints the same for a program. It is
deterministic and part of the gate. Run it after you change anything that a user sees.

- **The threshold is a ratchet.** Raise it in the commit that raises the score, and name the finding
  that moved. Do not lower it to turn a red run green: that makes the gate weaker for good. It stands
  in `package.json`, `.github/workflows/ci.yml` and `DEVELOPMENT.md`, so change the three together.
- **Do not add infrastructure for the score.** A toast provider with nothing to report, or a command
  menu with nothing to search, is dead code that scores well. `DEVELOPMENT.md` records the waived
  findings and the reasons.
- **A finding can be wrong.** `theme-hotkey-present` fails although `src/components/theme-provider.tsx`
  implements the shortcut and guards it. Read the evidence first, and record a false negative instead
  of adding a second implementation.
- `npx shadscan --check-ui <url>` renders a page and measures contrast, pointer-target size and mobile
  overflow. Use it when you have a route to point at.

### improve

`/improve` audits and writes plans into `plans/`. It never edits source, and it is not in the gate.

- Use it for questions of judgement: what to do next, where the technical debt is, and, with
  `/improve branch` before a substantial pull request, what the branch broke that the gate does not
  check.
- A plan that it wrote is a proposal. It is not authority to change an invariant of `AGENTS.md`.
- Do not run `/improve execute` here unless the owner asked for it. It dispatches another writer, and
  one repository has one writer per task.
