# Feeds

The pages under `/feeds`: the RSS and Atom feeds that a user follows, and the entries of one feed. The rules of the reads and of the automatic captures are in the Platform spec `docs/specs/feeds.md`; the types come from the pinned contract.

## Availability

- The pages and their entry in the navigation need the capability `feeds.manage`. Platform does not publish it as long as it reads no feeds, so until then `/feeds` explains that the deployment does not have the page.
- Platform sends messages with a link to `/feeds`, so the path is fixed. A direct open without a session leads back to it after the sign-in.
- With the capability, a `503` for a new feed means that nothing reads feeds in this installation, and the form says so.

## Addresses

- An address can hold a private token in its path or in its query. It is never in a URL of this client, in an error text or in a log. Routes use the id of the feed.
- A feed without a title is named by the host of its address, in the list, in headings and in dialogs. Only its own page shows the whole address, and a choice shows those of the candidates.
- Titles and addresses come from other people. They are shown as text, and only an address with `http` or `https` becomes a link.

## The list

- `/feeds` shows 25 feeds at a time, the newest first, with `page` in the address. Each has its state, the next read or the next try, the number of entries that wait, and how much of its own bound of a day is used. A save by a click does not count. The page of a feed shows the same.
- "Today" shows how many entries all feeds together saved without a click on this day in UTC, and the bound. With a bound of 0 the page says that nothing is saved without a click, and the form offers no entries to save.
- The page says before a feed is added that every new entry is saved without a further step and that each can cost an analysis.

| `state`       | The page says                                                                                       |
| ------------- | --------------------------------------------------------------------------------------------------- |
| `pending`     | Waiting for the first read                                                                          |
| `choosing`    | The site has several feeds, and one has to be chosen                                                |
| `active`      | The last read ended well                                                                            |
| `failing`     | The last read failed, and why                                                                       |
| `paused`      | Paused by the user, or stopped, and why. With `no_feed` and `failing` also why the last read failed |
| another value | The value itself                                                                                    |

- While a feed is `pending`, the page reads again 5 seconds after each answer. In the list, a failed read ends this until the user tries again.

## A new feed

- The form takes the address of a feed or of a site and how many of the newest entries, 0 to 5, are saved too. The server checks the address.
- A `201` says that the user follows the feed now. A `200` says that the subscription was there already and that nothing changed. Both link to the feed.
- After a failure the address stays in the field. A `400`, the limit of 200 feeds and a `503` have their own sentences. Without a clear answer the page says that the feed can be added again, because Platform never adds it twice.

## The feeds of another reader

- A second, quieter form takes an OPML file and sends it unchanged, as `application/octet-stream`. The browser does not parse it. A file above 1 MiB is not sent, and the page says so when it is chosen.
- Before the import the page says that the folders and names of the file are not kept, that the entries that are there already are not saved, and that new entries are saved within the bounds of a day and can cost an analysis. An installation that saves nothing by itself does not say the last part.
- The result names how many feeds were added, were there already, have an address that Ratatoskr does not read, or had no place under the limit of 200. A part that is zero is left out. All zero means that the file has no feeds. The focus goes to the result, and the list reads again.
- Platform reads new feeds one after another. The page says that this can take several minutes and does not wait for it.
- After a failure the file stays chosen. A `400`, a `413` and a `503` have their own sentences. Without a clear answer the page says that the file can be imported again, because a feed is never added twice.

## One feed

- `/feeds/<id>` shows the state, the addresses, the last read that ended well, the entries, the settings and the end of the subscription. An id that the server does not know, or refuses, is "No such feed".
- In the state `choosing` the page shows the candidates with title, format and address instead of the entries. The user takes one, or lets Platform look at the address again. Then the focus goes to the state.
- "Pause the feed" and "Read the feed again" are one control and need no confirmation, because each undoes the other. There is no pause before the choice of a feed.
- The settings are the title and the bound of a day, 1 to 50. Only what changed is sent. An empty title brings the one of the feed back.
- A change shows what the server answered. After an answer that leaves the result open, the page says that it is not known whether the feed changed.
- The end asks first. It says that the list of entries is forgotten and that what was saved stays. A feed that another tab ended counts as ended.

## Entries

- The list has 25 entries at a time and "Load more" follows `next_cursor`. A choice shows one state only and is in the address as `entries`. When the server refuses an old cursor, the list starts again and says so.

| `state`    | The page says                                                                                |
| ---------- | -------------------------------------------------------------------------------------------- |
| `known`    | Not saved: it is an older entry                                                              |
| `waiting`  | It waits for its turn                                                                        |
| `skipped`  | Not saved: it waited too long                                                                |
| `captured` | Being saved, saved, saved with something missing, failed or stopped, from `operation_status` |

- An entry with an `analysis_id` leads to the analysis, and one with only an operation leads to that.
- "Save this entry" is there unless a capture runs or succeeded. After the answer, the row shows the operation, and the focus goes to its state. "Refresh the entries" shows how it went on.

The page of an operation and the recent captures say when an operation came from a feed.

Tests: `src/features/feeds/*.test.tsx`, `src/features/operations/operation-origin.test.tsx`, `e2e/feeds.spec.ts`.
