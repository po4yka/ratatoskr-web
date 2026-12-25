import { fireEvent, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { github, renderGithub, repository } from "@/test/github-fixtures"
import type { Answers } from "@/test/library-fixtures"
import untrackExample from "@/test/platform-examples/github/repository-actions/untrack-answer.json"
import heldExample from "@/test/platform-examples/github/repository-actions/untrack-still-held-answer.json"

const ACTION = "POST /v1/gh/repositories/actions"
const NOTHING_ELSE = { starred: false, lists: [] }

/** The page of a repository that the user tracks until the action. */
function open(changes: object, answers: Answers = {}) {
  let tracked = true
  return renderGithub(`/github/${repository.id}`, {
    [github.repository]: () => ({ ...repository, ...changes, tracked }),
    [ACTION]: () => {
      tracked = false
      return untrackExample
    },
    ...answers,
  })
}
const press = async (name: string) =>
  fireEvent.click(await screen.findByRole("button", { name }))

describe("the end of tracking", () => {
  it("sends neither an account nor a confirmation, and asks GitHub nothing", async () => {
    const calls = open(NOTHING_ELSE)
    await press("Stop tracking…")
    expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      "Stop tracking acme/widget-1?"
    )
    await press("Stop tracking it")

    expect(
      await screen.findByText("You do not track it any more.")
    ).toBeInTheDocument()
    expect(
      screen.getByText(/no longer asked to back it up for you/i)
    ).toBeInTheDocument()
    expect(
      await screen.findByRole("button", { name: "Track…" })
    ).toBeInTheDocument()
    const posts = calls.filter(({ method }) => method === "POST")
    expect(posts.map(({ body }) => body)).toEqual([
      {
        mode: "untrack",
        target: {
          canonical_url: "https://github.com/acme/widget-1",
          github_repository_numeric_id: repository.github_repository_numeric_id,
          repository_full_name: "acme/widget-1",
        },
        idempotency_key: expect.any(String),
      },
    ])
  })

  it.each([
    [NOTHING_ELSE, /no longer asks Vault .* for you/],
    [
      { starred: true, lists: [] },
      /your star stays, so Vault is still asked to back it up/i,
    ],
    [
      { starred: false, lists: [{ id: "1", name: "Reading" }] },
      /your star list Reading stays, so/i,
    ],
    [
      { starred: true, lists: [{ id: "1", name: "Reading" }] },
      /your star and your star list Reading stay, so/i,
    ],
  ])("says before what stays: %j", async (changes, text) => {
    open(changes)
    await press("Stop tracking…")
    const question = await screen.findByRole("alertdialog")
    expect(question).toHaveTextContent(text)
    expect(question).toHaveTextContent(/Vault deletes nothing/)
  })

  it("says afterwards that the backup goes on", async () => {
    open({ starred: true }, { [ACTION]: () => heldExample })
    await press("Stop tracking…")
    await press("Stop tracking it")
    expect(
      await screen.findByText(/still asked to back it up, because you/i)
    ).toBeInTheDocument()
  })
})
