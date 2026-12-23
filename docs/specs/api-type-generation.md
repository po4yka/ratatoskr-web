# API type generation

How the TypeScript types of the Platform API stay equal to a pinned copy of its OpenAPI document. A difference fails the build instead of a call at run time.

## The pinned document

- `openapi/openapi.json` is the copy. `openapi/openapi.lock.json` records the SHA-256 digest of its bytes, the Platform commit it came from, and the name and version of the generator.
- The lock file has no timestamp, so the same input gives the same lock file.

## Generated types

- `src/api/generated/schema.ts` is generated and committed. Its first lines say that it is generated and must not be edited.
- Generation is deterministic. The same document gives the same bytes, whatever the time, the locale or the order of files.
- Client code imports the shapes of the API from this module and does not write them again by hand. These files are the exception and hold shapes written by hand: `src/features/notes/`, and `publications-source.ts`, `releases-source.ts` and `sites-source.ts` in `src/features/sites/`. The pinned document does not describe the notes read routes, the publications and the release history yet.
- Planned: the generated types for the shapes that the pinned document has now, such as the notes connect and write requests and the site list.

## The check

- `npm run api:check` first compares the digest of the document with the lock file. Then it generates the types into a temporary directory and compares them with the committed module.
- It exits with 0 on a match. On a difference it exits non-zero and names the files that disagree. It never changes a tracked file.
- CI runs it before the tests, and the command list in `DEVELOPMENT.md` has it in the same place.

Tests: `src/api/contract-pin.test.ts`, `src/api/generation.test.ts`, `src/api/drift.test.ts`, `src/api/gate-parity.test.ts`, `src/api/schema-consumer.test.ts`.
