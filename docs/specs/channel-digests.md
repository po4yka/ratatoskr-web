# Channel digests

The pages under `/digests`: the public Telegram channels of the user, a digest on demand, the digests that were made, and the text of one digest with its sources. The routes are in the Platform spec `docs/specs/channel-digests.md`; the types come from the pinned contract.

## Availability

- The pages and their entry in the navigation need the capability `channel_digests.manage`.
- With the capability, a `502` or `503` of a read means that Channel Digests does not answer now. Each part of the page has its own reads and its own retry, so one that fails leaves the others.

## Channels

- The form takes the name of a public channel as `@name`, `name`, `t.me/name` or `https://t.me/name`, in any case, and sends it in lower case. Anything else, for example an invite link, is refused with a sentence, and nothing is sent.
- Each channel shows whether it is in new digests, and what Telegram last answered about it:

| `read_state` | The page says |
|---|---|
| `not_read_yet` | No digest has asked Telegram for it yet |
| `available` | Telegram knows it, with the time of `read_state_at` |
| `not_found` | Telegram knows no public channel with this name, with the time |
| `unavailable` | Telegram has not answered about it yet, with the time of the last try |
| another value | The value itself |

- "Switch off" and "Switch on" need no confirmation: the digests stay, and the same button undoes the change. There is no way to delete a channel, because the service has none.
- A change is accepted first and applied later. The page says "Waiting until @name is on" and claims the new state only after the [operation](capture-operation-tracking.md) has succeeded. Then it reads the list again. When the operation fails, the page shows its messages and a link to it.
- After an answer that leaves the result open, the page says that it is not known whether the channel changed. The next try of the same change carries the same `Idempotency-Key`.

## A digest now

- The user chooses the language, Russian or English. The server covers the 24 hours before it accepts the request.
- The page offers no digest when all channels are loaded and none is on.
- The request opens the page of its operation, which follows it. A request without an answer keeps its key for the next try.

The operation of a digest shows, besides its state and messages:

- the link "Read the digest", when it has a result of the kind `channel_digest.result`;
- that the channels had no post in the last 24 hours, when it succeeded with the stage `no_sources`;
- the names to correct, when it failed with `channel_digest.channels_not_found`. The operation does not name them. The page reads the first 100 channels and names those that are on and `not_found`. When that read fails or finds none, it only says that the names have to be corrected.

## The daily digest

- The page shows the schedule only to a session with `platform.schedules.inspect`. For others it reads nothing and says nothing.
- It looks through `GET /v1/admin/schedules` for `daily-digest` of the service `ratatoskr-channel-digests`, page by page, and shows when the next one comes, that the schedule is switched off, or that none is scheduled. A failed read is a failure, not "none".

## The digests

- The list shows each digest with its time, how it ended, what started it and its language. A failed one shows the reason. A reason that the client does not know is shown as it is.
- The list holds only the runs that Knowledge answered. The page always says that a run that found no post, or that failed before the summary, is not in it. An empty list is no failure.

## One digest

- `/digests/<id>` shows the headline, the overview, the topics, the notable posts, how many of the selected posts the text uses, and the window of the posts.
- The warnings of the text say why it is partial. An unknown one is shown as it is. A digest can end as complete and still have warnings.
- The texts come from a model that read public posts. They are shown as text, never as HTML, and carry the language of the digest.
- Each topic and each notable post lists the posts that it cites: the channel, the time and a link to the post. Only an address with `http` or `https` becomes a link. A citation without an entry in `sources` is counted as a post whose source is not known any more. Absent `sources` are an empty list.
- A failed digest shows the reason and that it has no text. An id that the server does not know, or refuses, is "No such digest".

## Pages of a list

- The channels come 100 at a time, the digests too, and "Load more" follows `next_cursor`.
- When the server refuses an old cursor with `400`, the list starts again by itself with the first page and says so. When that read is refused too, the page shows the failure and what was loaded before, and tries again only when the user asks.

Tests: `src/features/channel-digests/*.test.tsx`, `e2e/channel-digests.spec.ts`.
