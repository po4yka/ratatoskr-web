# GitHub catalog

The pages `/github`, `/github/{id}` and `/connections`: the GitHub account, the repositories of the user and the way to their analyses. The page of one repository can also star and track it.

## Availability

- The pages need the section `github` in `services` of the capability document ([capability-gating.md](capability-gating.md)). Without it there is no menu entry, and a direct link explains that the deployment does not offer the page.
- When the service does not answer (`502` or `503`), each part of the page says that GitHub Catalog does not answer now. After a `504` it says that the server did not answer in time. Both offer to try again. The rest of the client works.
- Names, descriptions, languages and list names are text of other people. They are shown as text and never as markup.
- `status`, `failure_code` and `left_out` can get new values. A value that the client does not know is shown as it is.

## Account

- `GET /v1/gh/account` gives the login, the state, the permissions that the token lacks or that could not be checked, and the last run of three synchronizations: all stars, new stars and star lists.
- For each run the page shows how and when it ended, the reason of a failure, and what it did not bring up to date. When the run did not complete, it also shows the last one that did. Without a run it says that none has ended.
- With `reauthorization_required` the page says that GitHub refused the token, and names the command `reconnect-pat` of the operator.
- `404` means that no account is connected. The page says so and names the command `connect-pat` of the operator. There is no form for a token and no OAuth: no route takes them.

## Repositories

- `GET /v1/gh/repositories` gives one page at a time. "Load more" adds the next one behind the ones that are there. A page that fails leaves them, and can be tried again. When the server refuses the place with `400`, the next try starts from the beginning.
- The filters are in the address: `relation` (`starred` or `tracked`) and `list` (the id of a star list). A value that is not valid is left out. The choice holds the first 100 star lists. An address can name another one, and the filter then still works.
- An empty catalog and a filter without a match have different texts. A star list that does not exist (`404`) has its own.
- A repository without `fetched_at` says that GitHub has given no details yet. Missing values are never shown as zero.

## One repository

- The page shows the relation, the star lists, the times and what GitHub said, with the time of that state. `404` and `400` mean that there is no such repository.
- It shows the state of the newest analysis request. Next to it, it looks up the analysis with `GET /v1/library/sources/repository/{source_id}/analysis` and links to the [reader](archive-search-reader.md). `404` means that the library has none, and any other failure can be tried again.
- The lookup needs the capability `library.search`. Without it the page says that the library is not available, and sends no request.

## Star and track

- The page of a repository offers "Star at GitHub" when the user has not starred it, and "Track" or "Stop tracking", whichever applies. A repository without a name offers none of them, because each request names it. There is no control yet that takes a star back, because the account answer of the contract does not name the account that the request needs.
- A press on "Star at GitHub" or "Track" first sends `POST /v1/gh/repositories/preview`. The page asks nothing and sends no action when `available_actions` does not have the action, when the number of the repository is another one, or when the preview fails. It says why.
- Then a question names the repository and the consequence. The button that does it never has the first focus.
- The confirmation sends `POST /v1/gh/repositories/actions` with the target of the preview. `idempotency_key` is a member of the body, and `confirmation_evidence_ref` is `web-confirmation:<uuid>`. Only `star` sends `account_ref`.
- The answer `200` alone is no success. `aggregate` says whether all, a part or nothing was done, and each step that belongs to the action has its own sentence. An accepted backup is named as asked for, not as done.
- "Stop tracking" sends no preview, so it also works for a repository that GitHub does not have any more. Its question says which ties of the user stay (the star and the star lists), whether Vault is therefore still asked for a backup, and that Vault deletes nothing. The request `untrack` has no account and no confirmation. An API answer never speaks of other users, so the page does not either.
- After `github.action.in_progress`, a `5xx` or a lost answer, the question stays open and "Try again" sends the same request with the same key. After any `200`, or when the question was closed, a new attempt has a new key and a new confirmation.
- After an answer the page reads the repository again.

## Connections

- `/connections` shows the GitHub account as above. It offers no way to connect or disconnect, because no route does.
- It says that no route tells the state of X, Instagram and Threads yet.

Tests: `src/features/github/account-section.test.tsx`, `src/features/github/github-page.test.tsx`, `src/features/github/repository-page.test.tsx`, `src/features/github/repository-actions.test.tsx`, `src/features/github/repository-untrack.test.tsx`, `src/features/connections/connections-page.test.tsx`, `src/app/github-route.test.tsx`, `e2e/github.spec.ts`.
