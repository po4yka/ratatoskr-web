# Plan: a page for the feeds

Goal: a user follows RSS and Atom feeds in the browser, sees how each one does, and saves entries.

## Decisions

- Two routes: `/feeds` has the form, the bound of the day and the list; `/feeds/<id>` has one feed with its state,
  settings and entries. The id is the one of Platform, so no address gets into a URL of a page.
- The gate is `feeds.manage`. Platform does not publish it yet, so the page explains its absence until then.
- The heading of a feed without a title is the host of its address, because the address can hold a token.
- The gateway tells the caller the status of an answer on request. Only that divides a new feed from an old one.
- A `pending` feed is read again every 5 seconds. Every other state changes hours later, so nothing polls for it.
- A change shows what the server answered with, and nothing before that.
- The use of the bound of one feed is not in the contract. The page shows the bound and does not guess the use.

## Steps

1. The status of an answer in the gateway.
2. The list, the form and the bounds.
3. One feed: state, choice, pause, settings, end.
4. The entries and the capture of one.
5. The origin of an operation on its page and in the recent captures.
6. The mock Platform, axe on each page and state, one keyboard path, screenshots.

## Check

The unit tests of `src/features/feeds`, `e2e/feeds.spec.ts`, the accessibility matrix, and the gate.
