import { fireEvent, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"
import { feeds, pageOf, pending, renderFeeds } from "@/test/feed-fixtures"
import { failing, type Answers } from "@/test/library-fixtures"

type Counts = components["schemas"]["FeedImport"]

const OPML =
  '<opml><body><outline xmlUrl="https://example.org/a.xml"/></body></opml>'
const nothing: Counts = { added: 0, existing: 0, refused: 0, over_limit: 0 }
const sent = (calls: GatewayRequest[]) =>
  calls.filter(({ path }) => path === "/v1/feeds/import")
const field = () => screen.findByLabelText<HTMLInputElement>("OPML file")

async function choose(content = OPML) {
  const file = new File([content], "feeds.opml", { type: "text/x-opml" })
  fireEvent.change(await field(), { target: { files: [file] } })
}
// jsdom does not count a file that a test sets as a value of the field.
const send = () =>
  fireEvent.submit(
    screen.getByRole<HTMLButtonElement>("button", { name: "Import the feeds" })
      .form!
  )

async function importing(answer: Answers[string], rest: Answers = {}) {
  const calls = renderFeeds({ [feeds.import]: answer, ...rest })
  await choose()
  send()
  return calls
}

describe("the import of feeds", () => {
  it("says before what is kept and what is saved", async () => {
    renderFeeds()
    const words = await screen.findByText(/folders and names .* are not kept/)
    expect(words).toHaveTextContent(/entries that are there already/)
    expect(words).toHaveTextContent(/New entries are saved within the bounds/)
  })

  it("sends the file as it is and reads the list again", async () => {
    let isThere = false
    const calls = await importing(
      () => {
        isThere = true
        return { ...nothing, added: 1 }
      },
      { [feeds.list]: () => pageOf(isThere ? [pending] : []) }
    )
    const outcome = await screen.findByText(/^1 feed was added\./)
    expect(outcome).toHaveTextContent(/one after another.*several minutes/)
    expect(outcome).toHaveAttribute("role", "status")
    expect(outcome).toHaveFocus()
    expect(
      await screen.findByRole("link", { name: "example.com" })
    ).toBeVisible()
    const [request] = sent(calls)
    expect(request.method).toBe("POST")
    expect(new TextDecoder().decode(request.bytes)).toBe(OPML)
    expect(request.headers).toBeUndefined()
  })

  it.each<[Partial<Counts>, string]>([
    [{ existing: 1 }, "1 feed was there already."],
    [
      { existing: 2, refused: 1 },
      "2 feeds were there already. 1 feed has an address that Ratatoskr does not read.",
    ],
    [
      { refused: 3, over_limit: 4 },
      "3 feeds have an address that Ratatoskr does not read. 4 feeds had no place, because you can follow at most 200.",
    ],
    [{}, "The file has no feeds."],
  ])("names only what there is: %j", async (counts, words) => {
    await importing(() => ({ ...nothing, ...counts }))
    expect(await screen.findByText(words)).toBeVisible()
  })

  it("promises no saves where this installation saves nothing itself", async () => {
    renderFeeds({ [feeds.list]: () => ({ ...pageOf([]), daily_captures: 0 }) })
    await screen.findByText("You follow no feed yet.")
    expect(screen.getByText(/are not kept/)).not.toHaveTextContent(
      "New entries"
    )
  })

  it("does not send a file above 1 MiB", async () => {
    const calls = renderFeeds()
    await choose("x".repeat(1024 * 1024 + 1))
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The file is larger than 1 MiB."
    )
    send()
    expect(sent(calls)).toHaveLength(0)
  })

  it.each([
    [
      { kind: "invalid", status: 400 },
      /no complete OPML file in UTF-8\. No feed was added/,
    ],
    [{ kind: "terminal", status: 413 }, /The file is too large/],
    [{ kind: "terminal", status: 503 }, /reads no feeds now/],
    [
      { kind: "terminal", status: 429, retryAfterSeconds: 20 },
      /too many requests.*20 seconds/,
    ],
    [
      { kind: "terminal", status: 504 },
      /not known whether feeds were added.*never added twice/,
    ],
    [{ kind: "offline" }, /not known whether feeds were added/],
  ])(
    "keeps the file after a failure and says why: %j",
    async (failure, words) => {
      await importing(failing(failure))
      expect(await screen.findByRole("alert")).toHaveTextContent(words)
      expect((await field()).files).toHaveLength(1)
      expect(
        screen.getByRole("button", { name: "Import the feeds" })
      ).not.toHaveAttribute("aria-disabled", "true")
    }
  )
})
