# ChatGPT archive

The pages under `/archives/chatgpt`: conversations, projects and imports. They only read, except for the [upload of an export](claude-archive.md#the-upload-of-an-export) on the page of the imports.

The rules of [claude-archive.md](claude-archive.md) for the availability, the lists, a conversation, the long texts, the imports, the upload and the analysis hold here too, with the section `chatgpt` in `services`. This page names only what differs.

## What the service does not have

- There are no Artifacts, no state of a record at ChatGPT, no number of knowledge documents and no list of files that are not proven to have arrived. No page has a place or a word for them. `/archives/chatgpt/artifacts` is no page.

## The branch of a conversation

- `current_message_id` names the last message of the branch that ChatGPT showed. The page opens on that branch, and at a fork that is not on it on the newest message. Messages below that last one are shown too.
- The messages come in pages, so that message can be missing at first. At a fork the page then takes the newest message, and it says that the branch that ChatGPT showed is not loaded yet.
- When "Load more" brings it, the messages on the page stay as they are. The page says "ChatGPT showed another branch." and has the button "Open the branch of ChatGPT". The button also leads back after the reader has chosen another alternative. On that branch it is off and keeps the focus.
- Without the field, or when the list ends without that message, the page follows the rule of Claude and says nothing about it. The same holds for loaded messages without any fork.

## The parts of a message

- Only `text` is open. `thinking`, `tool_call`, `tool_result`, `context`, `image`, `file`, `attachment` and `unknown` are folded under their kind and name. `context` is called "Standing instructions".
- An attachment says that its text is what the export says about the file, not what is in it.
- A value in JSON is shown as the text that it is. The client never parses it, because a page of it is no whole value.

## Projects

- An export of ChatGPT has no list of projects. The empty page says that in one sentence.
- The list of conversations offers the choice of a project only when there is one, its read failed, or the address names one. That is also so for Claude.

## Imports

- An archive that was imported again has one entry for each run. Loaded entries with the same `archive_id` say that the archive was imported more than once.

Tests: `src/features/chatgpt/conversation.test.tsx`, `src/features/chatgpt/records.test.tsx`, `src/features/ai-archive/archive-upload.test.tsx`, `src/features/ai-archive/branches.test.ts`, `e2e/chatgpt.spec.ts`, `e2e/ai-archive-upload.spec.ts`.
