# Claude archive

The pages under `/archives/claude`: conversations, projects, Artifacts and imports. They only read, except for the [upload of an export](#the-upload-of-an-export) on the page of the imports.

## Availability

- The pages need the section `claude` in `services` of the capability document ([capability-gating.md](capability-gating.md)).
- When the service does not answer (`502` or `503`), the page says that Claude Archive does not answer now. After a `504` it says that the server did not answer in time. Both offer to try again, and the rest of the client works.
- Every text comes from other people or from a model. It is shown as text and never as markup. That is also true for an Artifact of the type HTML or SVG: no page runs it.
- `upstream_state`, `role`, `kind`, `state`, the acquisition and the completeness can get new values. A value that the client does not know is shown as it is.

## Lists

- `/archives/claude` lists the conversations, `/projects`, `/artifacts` and `/imports` below it the others. "Load more" follows the cursor. A page that fails leaves the ones before it.
- `?project=` narrows the conversations, and `?conversation=` the Artifacts. A value that is not an id is left out. The choice of a project holds the first 100, and it is there only when there is a project, its read failed, or the address names one.
- A record that is not in the latest export says so. A record without a title has a stand-in that says that it is untitled.

## One conversation

- The page shows its times, its state at Claude, the number of messages in all branches, and the ways to its project and its Artifacts.
- Messages with the same parent are alternatives. The page shows one branch at a time, and first the newest message at each fork. A fork says "Alternative 1 of 2" and has buttons for the others. The page also says how many loaded messages are in other branches.
- "Load more" keeps the branch that is on the page, also when it brings a newer alternative.
- An export without any parent is one line. When a conversation has more than one message without a parent, or the parent is not loaded yet, these messages are alternatives for the start.
- Text and markdown are shown at once. Every other kind of part (thinking, tool calls, attachments and others) is folded under its kind and its name.
- A long text loads page by page. When the server refuses the place with `400`, the text has changed, and the next try reads it from its start. A part that did not fit the page of its message has a button of its own.

## Projects

- A project shows its description, its instructions, the number of conversations and knowledge documents, and the way to its conversations.

## Artifacts

- An Artifact shows its facts, the way to its conversation or project, and all versions, the newest first. `?version=` opens one of them, and without it the newest is open.
- A version without text says whether the archive has none or the stored bytes are not text.

## Imports

- An import shows its state, when it arrived and ended, its size, and the report: how much was read, the warnings, the files that are not proven to have arrived, and every count that is not zero.
- Only the status `complete` of the report is shown as a complete reading. Without a report the page says so.

## The upload of an export

- The page of the imports has the form only when the deployment has `ai_archives.claude`, for ChatGPT `ai_archives.chatgpt`. Platform names them for a browser session. The pages then name the form first and the Export Agent second, also where the archive has no conversation yet. Without the capability they name only the Export Agent.
- The form says before the upload: the browser reads the whole file first; the page has to stay open until all of it is sent; the same file goes on where it stopped when it is chosen again within a day, and is read again; the texts of the conversations, of their text attachments and of the projects go to a remote model, and the reasoning of the model and the output of tools do not; the analysis has a limit of its own, so a large archive can take weeks. It gives no number of that limit, because the server sets it.
- An export of Claude can be several ZIP files. The form asks for each one, because each is an import of its own.
- The upload is the one of a [data export](social-posts.md#the-import-of-a-data-export), with the same steps, waits, stops and failures. These things differ:
  - The requests go to `/v1/ai-archives/{provider}`, and the codes start with `platform.ai_archive`.
  - A file has at most 10737418240 bytes. The server can take less and then answers `413`.
  - A chunk has 16 MiB, the most that the contract has. The limit of requests is one for all sessions of the user, and larger chunks need fewer requests.
  - A `404` for the preparation says that the archive takes no exports now.
- The `Idempotency-Key` is `{provider}:{sha256}`. The Export Agent has keys of another form. When another kind of client has used the key all the same (`platform.request.idempotency_conflict`), the form says so and offers "Import it again" with the next key, as after an import that has ended.
- The operation of the kind `ai_archive.import` leads back to the imports of its archive.

## Analysis

- A conversation and a project look up their analysis in the library by `source_id`, with the families `ai_archive_conversation` and `ai_archive_project`, and link to the [reader](archive-search-reader.md). The rules are those of a [repository](github-catalog.md#one-repository).

Tests: `src/features/ai-archive/branches.test.ts`, `src/features/claude/conversations-page.test.tsx`, `src/features/claude/conversation-page.test.tsx`, `src/features/claude/records.test.tsx`, `src/features/ai-archive/archive-upload.test.tsx`, `e2e/claude.spec.ts`, `e2e/ai-archive-upload.spec.ts`.
