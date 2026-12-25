import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"
import { github, renderGithub, repository } from "@/test/github-fixtures"
import { failing, type Answers } from "@/test/library-fixtures"
import previewExample from "@/test/platform-examples/github/repository-actions/preview-answer.json"
import partialExample from "@/test/platform-examples/github/repository-actions/star-partial-answer.json"
import refusedExample from "@/test/platform-examples/github/repository-actions/star-refused-answer.json"
import starExample from "@/test/platform-examples/github/repository-actions/star-answer.json"
import trackExample from "@/test/platform-examples/github/repository-actions/track-answer.json"

type Request = components["schemas"]["RepositoryActionRequest"]
const PREVIEW = "POST /v1/gh/repositories/preview"
const ACTION = "POST /v1/gh/repositories/actions"
const preview = {
  ...previewExample,
  target: {
    canonical_url: "https://github.com/acme/widget-1",
    github_repository_numeric_id: repository.github_repository_numeric_id,
    repository_full_name: "acme/widget-1",
  },
}

const open = (changes: object, answers: Answers = {}) =>
  renderGithub(`/github/${repository.id}`, {
    [github.repository]: () => ({ ...repository, ...changes }),
    [PREVIEW]: () => preview,
    ...answers,
  })
const press = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole("button", { name }))
const question = () => screen.findByRole("alertdialog")
const bodies = (calls: GatewayRequest[], path: string) =>
  calls.filter((call) => call.path === path).map(({ body }) => body as Request)
const sent = (calls: GatewayRequest[]) =>
  bodies(calls, "/v1/gh/repositories/actions")

const NEITHER = { starred: false, tracked: false }
const UUID = /[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/

describe("the actions on a repository", () => {
  it("offers only what the user does not have", async () => {
    open({ starred: true, tracked: false })
    expect(
      await screen.findByRole("button", { name: "Track…" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Remove the star…" })
    ).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /^star/i })).toBeNull()
  })

  it("stars with the target and the account of the preview, after a question", async () => {
    const calls = open(NEITHER, { [ACTION]: () => starExample })
    await press("Star at GitHub…")
    const dialog = await question()
    expect(dialog).toHaveTextContent("Star acme/widget-1 at GitHub?")
    expect(bodies(calls, "/v1/gh/repositories/preview")).toEqual([
      { repository_url: "https://github.com/acme/widget-1" },
    ])
    expect(sent(calls)).toEqual([])

    await press("Set the star")
    expect(await screen.findByText("GitHub has the star.")).toBeInTheDocument()
    expect(
      screen.getByText("A backup is asked for. It does not exist yet.")
    ).toBeInTheDocument()
    const [body] = sent(calls)
    expect(body).toEqual({
      mode: "star",
      target: preview.target,
      account_ref: preview.account_ref,
      idempotency_key: expect.stringMatching(UUID),
      confirmation_evidence_ref: expect.stringMatching(
        new RegExp(`^web-confirmation:${UUID.source}`)
      ),
    })
  })

  it("tracks without an account, and reads the repository again", async () => {
    let tracked = false
    const calls = open(
      {},
      {
        [github.repository]: () => ({ ...repository, starred: true, tracked }),
        [ACTION]: () => {
          tracked = true
          return trackExample
        },
      }
    )
    await press("Track…")
    expect(await question()).toHaveTextContent("Nothing changes at GitHub.")
    await press("Track it")
    expect(await screen.findByText("Starred, tracked")).toBeInTheDocument()
    expect(sent(calls)[0]).not.toHaveProperty("account_ref")
    expect(screen.queryByRole("button", { name: "Track…" })).toBeNull()
  })

  it.each([
    [partialExample, "Only a part was done.", /Star: GitHub did not complete/],
    [refusedExample, "No step succeeded.", /Star: the token .* lacks the perm/],
  ])(
    "does not take a 200 for a success: %#",
    async (...[answer, lead, reason]) => {
      open(NEITHER, { [ACTION]: () => answer })
      await press("Star at GitHub…")
      await press("Set the star")
      expect(await screen.findByText(lead)).toBeInTheDocument()
      expect(screen.getByText(reason)).toBeInTheDocument()
      expect(screen.queryByText("GitHub has the star.")).toBeNull()
    }
  )

  it.each([
    [409, "github.action.in_progress"],
    [503, "github.action.in_progress"],
    [504, undefined],
  ])("repeats the same request after a %i", async (status, code) => {
    let isFirst = true
    const calls = open(NEITHER, {
      [ACTION]: () => {
        if (!isFirst) return starExample
        isFirst = false
        throw { kind: "terminal", status, code }
      },
    })
    await press("Star at GitHub…")
    await press("Set the star")
    expect(
      await within(await question()).findByRole("alert")
    ).toHaveTextContent(
      code === undefined ? /not known whether/ : /still works on this/
    )
    await press("Try again")
    await screen.findByText("GitHub has the star.")
    const [first, second] = sent(calls)
    expect(second).toEqual(first)
  })

  it("uses a new key and a new confirmation for a new attempt", async () => {
    const calls = open(NEITHER, { [ACTION]: () => refusedExample })
    for (const count of [1, 2]) {
      await press("Star at GitHub…")
      await press("Set the star")
      await waitFor(() => expect(sent(calls)).toHaveLength(count))
      await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
    }
    const [first, second] = sent(calls)
    expect(second.idempotency_key).not.toBe(first.idempotency_key)
    expect(second.confirmation_evidence_ref).not.toBe(
      first.confirmation_evidence_ref
    )
  })
})

describe("the preview", () => {
  it.each([
    [
      "the account may not star",
      { ...preview, account_ref: null, available_actions: ["track"] },
      /account cannot star/i,
    ],
    [
      "another repository has the name now",
      {
        ...preview,
        target: { ...preview.target, github_repository_numeric_id: 999 },
      },
      /another repository/i,
    ],
  ])("asks nothing when %s", async (...[, answer, text]) => {
    const calls = open(NEITHER, { [PREVIEW]: () => answer })
    await press("Star at GitHub…")
    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(screen.queryByRole("alertdialog")).toBeNull()
    expect(sent(calls)).toEqual([])
  })

  it.each([
    [{ kind: "not-found", status: 404 }, /has another name now/],
    [{ kind: "terminal", status: 503 }, /does not answer now/],
  ])("explains a failure: %j", async (failure, text) => {
    open(NEITHER, { [PREVIEW]: failing(failure) })
    await press("Star at GitHub…")
    expect(await screen.findByRole("alert")).toHaveTextContent(text)
  })

  it("is not possible for a repository without a name", async () => {
    open({ ...NEITHER, full_name: null })
    await screen.findByRole("heading", { level: 1 })
    expect(screen.queryByRole("button", { name: /star|track/i })).toBeNull()
  })
})
