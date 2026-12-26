# Questions to the library

The pages under `/ask`: the user asks the own library in natural language, and reads the answer beside the passages that it cites. The rules of the questions are in the Platform spec `docs/specs/library-questions.md`; the types come from the pinned contract.

## Availability

- The entry in the navigation and the form need the capability `library.ask`. The routes do not: without the capability `/ask` explains that no questions are taken now, and the questions of the user stay readable and deletable there and at `/ask/<id>`.
- When it is not known what the deployment has, the page says so and offers to look again.
- The paths are fixed, because messages of Platform link to them.

## Asking

- The form takes a question of 1 to 1000 characters and the kinds of sources to search. Without a choice, the whole library is searched. The outer white space is cut, and an empty question is not sent.
- The form says that a model writes the answer and that this can cost money.
- Each question has one `Idempotency-Key`. Sending the same question again after a failure or an unclear outcome uses the same key, so it is not asked twice. Another text or another choice gets another key, and so does the next question after one that was taken.
- A question that was taken opens its own page. After a refusal the text stays in the form. `platform.library.open_question_limit_reached` has its own sentence.
- The text of a question is in no address and in no log. The address has only its id.

## The list

`/ask` shows the questions 20 at a time, the newest first, and grows with the cursor of the server. Each has its state and the time when it was asked. A question over 120 characters is cut in the list and in the heading, and its page shows all of it.

## One question

- Until a question has `finished_at`, the page reads it every 2 seconds. A `Retry-After` that is longer wins. After 2 minutes it stops and says that the answer comes later. Then it reads once each time when the window gets the focus or the user asks.
- A read that fails leaves what stands and says so. A question that was deleted elsewhere becomes "No such question".

| `state` | The page says |
|---|---|
| `queued`, `running` | Waiting for its turn, or looking in the library |
| `answered` | Answered, with the answer below |
| `nothing_found` | The library says nothing about the question. This is no failure |
| `failed` | Failed, and why. `limit_reached` also says when there is room again, or that only a higher limit helps. An unknown reason is left out |
| `withdrawn` | A source that the model got was deleted, and the answer with it |
| another value | The value itself |

- When the library was searched by words alone, the page says that a source in another language can be missing.

## The answer

- Each statement has the passages that it cites beside it, or below it on a narrow screen. The page says that a model wrote the statements and that nothing proves them.
- A passage shows its title, its kind, the day when it came into the library, and its text on demand. A link leads to `/documents/<analysis_id>`. A cited passage that is not in the answer is named as missing.
- Every text of a question, an answer and a passage is plain text. No part of it becomes a link, also not the address or the name of a site.

## Deletion

Deletion asks first. It takes the question and its answer away for good, and the sources stay. A question that is gone already counts as deleted.

Tests: `src/features/questions/*.test.tsx`, `e2e/questions.spec.ts`.
