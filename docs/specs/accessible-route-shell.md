# Accessible route shell

Keyboard, focus and accessibility behaviour of the public status page, the protected shell and its routes. Every user sees it.

## Focus

- After a navigation, focus moves to the main heading of the new page, with a visible indicator. When the page content loads later, focus moves when the heading appears, unless the user has pressed a key or a pointer in the meantime.
- A background refresh never takes focus. It stays on the control that has it.
- A menu or a dialog returns focus to the control that opened it.

## Keyboard

- The skip link is the first stop. It moves focus to the `main` landmark, and the next stop is in the page content.
- The skip link, navigation, retry and next-page buttons, menus, the theme switcher and dialogs are reachable in logical order. They work with Enter, Space and Escape as a user expects.
- Escape closes an open menu.

## Evidence

- `docs/ACCESSIBILITY_CHECKLIST.md` records the checks that were run, with their findings and fixes: axe results, keyboard, landmarks, focus, contrast, reduced motion, target size and narrow screens.
- The automated matrix covers the public status, the refusal that a member gets on the operational page, the owner operations, schedules and audit, the site sign-in, the session list, login, search and the reader. Each runs in light and dark at 320 and 1280 CSS pixels wide.
- A serious or critical axe finding is never accepted. It gets a failing test and a fix.
- A check that nobody did, such as a session with a real screen reader, is listed as not verified and never as passed.

Tests: `src/app/route-focus.test.tsx`, `e2e/accessibility.spec.ts`, `e2e/keyboard-navigation.spec.ts`.
