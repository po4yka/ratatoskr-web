import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  complete,
  digests,
  inactive,
  operation,
  OPERATION,
  partial,
  renderDigests,
} from "@/test/digest-fixtures"
import { failing } from "@/test/library-fixtures"

const start = () => screen.findByRole("button", { name: "Make a digest" })

describe("a digest now", () => {
  it("is asked for in the chosen language, and its operation opens", async () => {
    const calls = renderDigests({
      [digests.operation]: () =>
        operation({
          kind: "channel_digest.run",
          status: "failed",
          stage: "acquiring",
        }),
    })
    fireEvent.change(await screen.findByLabelText("Language of the digest"), {
      target: { value: "en" },
    })
    fireEvent.click(await start())
    expect(
      await screen.findByRole("heading", { level: 1, name: "Channel digest" })
    ).toBeVisible()
    expect(window.location.pathname).toBe(`/operations/${OPERATION}`)
    const run = calls.find(({ method }) => method === "POST")
    expect(run?.body).toEqual({ output_language: "en" })
    expect(run?.headers?.["Idempotency-Key"]).toBeTruthy()
  })

  it("is not offered while no channel is on", async () => {
    renderDigests({
      [digests.subscriptions]: () => ({ subscriptions: [inactive] }),
    })
    expect(
      await screen.findByText("Switch a channel on to make a digest.")
    ).toBeVisible()
    expect(screen.queryByRole("button", { name: "Make a digest" })).toBeNull()
  })

  it("keeps the key of a request without an answer", async () => {
    const calls = renderDigests({
      [digests.run]: failing({ kind: "terminal", status: 504 }),
    })
    fireEvent.click(await start())
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "it is not known whether a digest is being made"
    )
    fireEvent.click(await start())
    const runs = () => calls.filter(({ method }) => method === "POST")
    await waitFor(() => expect(runs()).toHaveLength(2))
    const [first, second] = runs().map(
      ({ headers }) => headers?.["Idempotency-Key"]
    )
    expect(second).toBe(first)
  })
})

describe("the digests that were made", () => {
  const rows = async () =>
    within(await screen.findByRole("list", { name: "Digests" })).getAllByRole(
      "listitem"
    )

  it("shows how each ended", async () => {
    renderDigests()
    const [whole, part, none] = await rows()
    expect(whole).toHaveTextContent("Complete")
    expect(whole).toHaveTextContent("Daily digest, in English")
    expect(part).toHaveTextContent("Asked for by you, in English")
    expect(within(part).getByRole("link")).toHaveAttribute(
      "href",
      `/digests/${partial.result_id}`
    )
    expect(part).toHaveTextContent("Partial: some posts are missing")
    expect(none).toHaveTextContent("Failed: the model did not answer in time")
  })

  it("shows a reason that it does not know as it is", async () => {
    renderDigests({
      [digests.results]: () => ({
        results: [
          { ...complete, outcome: "failed", safe_failure_class: "moon_phase" },
        ],
      }),
    })
    expect((await rows())[0]).toHaveTextContent("Failed: moon phase")
  })

  it("says which runs are not in it, also when it is empty", async () => {
    renderDigests({ [digests.results]: () => ({ results: [] }) })
    expect(await screen.findByText("No digest is here yet.")).toBeVisible()
    expect(
      screen.getByText(
        /A run that found no post, or that failed before the summary, is not here/
      )
    ).toBeVisible()
    expect(screen.queryByRole("alert")).toBeNull()
  })

  describe("with an old cursor", () => {
    const invalid = { kind: "invalid", status: 400 }
    const cursors = (calls: ReturnType<typeof renderDigests>) =>
      calls
        .filter(({ path }) => path.endsWith("/results"))
        .map(({ query }) => query?.cursor ?? null)
    const more = async () =>
      fireEvent.click(await screen.findByRole("button", { name: "Load more" }))

    it("starts again by itself, once, and says so", async () => {
      const calls = renderDigests({
        [digests.results]({ query }) {
          if (query?.cursor !== undefined) throw invalid
          return { results: [complete], next_cursor: "old" }
        },
      })
      await more()
      expect(
        await screen.findByText("The list changed, so it starts again.")
      ).toBeVisible()
      expect(await rows()).toHaveLength(1)
      expect(cursors(calls)).toEqual([null, "old", null])
      expect(screen.queryByRole("alert")).toBeNull()
    })

    it("shows the failure when the start is refused too", async () => {
      let isOld = false
      const calls = renderDigests({
        [digests.results]({ query }) {
          if (query?.cursor !== undefined) isOld = true
          if (isOld) throw invalid
          return { results: [complete], next_cursor: "old" }
        },
      })
      await more()
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "The digests could not load."
      )
      expect(cursors(calls)).toEqual([null, "old", null])
      expect(await rows()).toHaveLength(1)
    })
  })

  it("keeps none and a failed read apart", async () => {
    let answer: () => unknown = failing({ kind: "terminal", status: 502 })
    renderDigests({ [digests.results]: () => answer() })
    const text = await screen.findByText(/Channel Digests does not answer now/)
    expect(screen.queryByText("No digest is here yet.")).toBeNull()
    answer = () => ({ results: [] })
    fireEvent.click(
      within(text.closest<HTMLElement>("[role=alert]")!).getByRole("button")
    )
    expect(await screen.findByText("No digest is here yet.")).toBeVisible()
  })
})

it("is not there without the capability", async () => {
  renderDigests({
    "GET /v1/capabilities": () => ({ capabilities: [], services: [] }),
  })
  expect(
    await screen.findByText(/not available in this deployment/i)
  ).toBeVisible()
})
