import { screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { digest, digests, failed, renderDigests } from "@/test/digest-fixtures"
import { failing } from "@/test/library-fixtures"

const open = (answer: () => unknown = () => digest) =>
  renderDigests({ [digests.result]: answer }, `/digests/${digest.result_id}`)
const region = async (name: string) =>
  within(await screen.findByRole("region", { name }))

describe("one digest", () => {
  it("shows its text as text, in its language", async () => {
    open(() => ({
      ...digest,
      output_language: "ru",
      recap: { ...digest.recap, output_language: "ru" },
    }))
    const heading = await screen.findByRole("heading", {
      level: 1,
      name: "Frost ends the season",
    })
    expect(heading).toHaveAttribute("lang", "ru")
    const overview = await region("Overview")
    expect(overview.getByText(/One channel <b>disagrees<\/b>\./)).toBeVisible()
    expect(
      (await region("Topics")).getByRole("heading", { name: "Frost" })
    ).toBeVisible()
    expect(
      (await region("Notable posts")).getByText("Clay holds the cold.")
    ).toBeVisible()
  })

  it("says that it is partial, and why", async () => {
    open()
    expect(
      await screen.findByText("Partial: some posts are missing")
    ).toBeVisible()
    expect(
      screen.getByText(
        "Some posts did not fit, and the text does not use them."
      )
    ).toBeVisible()
    expect(screen.getByText("9 of 12 posts, 2 channels")).toBeVisible()
  })

  it("leads from a topic to its posts, and tells of one without a source", async () => {
    open()
    const topics = await region("Topics")
    const [link] = topics.getAllByRole("link")
    expect(link).toHaveAttribute("href", "https://t.me/garden_notes/41")
    expect(link).toHaveAttribute("rel", "noreferrer noopener")
    expect(link).toHaveTextContent("@garden_notes")
    expect(
      topics.getByText("1 more post, whose source is not known any more")
    ).toBeVisible()
  })

  it("takes an answer without sources", async () => {
    open(() => ({ ...digest, sources: undefined }))
    const topics = await region("Topics")
    expect(
      topics.getByText("2 posts, whose sources are not known any more")
    ).toBeVisible()
    expect(topics.queryByRole("link")).toBeNull()
  })

  it("makes no link of an address that is not one of the web", async () => {
    const [source] = digest.sources!
    open(() => ({
      ...digest,
      sources: [{ ...source, public_link: "javascript:alert(1)" }],
    }))
    const topics = await region("Topics")
    expect(topics.getByText(/@garden_notes/)).toBeVisible()
    expect(topics.queryByRole("link")).toBeNull()
  })

  it("shows a warning that it does not know as it is", async () => {
    open(() => ({
      ...digest,
      recap: { ...digest.recap, warnings: ["full_moon"] },
    }))
    expect(await screen.findByText("full moon")).toBeVisible()
  })

  it("shows why there is no text", async () => {
    open(() => ({ ...failed, result_id: digest.result_id }))
    expect(
      await screen.findByText("Failed: the model did not answer in time")
    ).toBeVisible()
    expect(screen.queryByRole("region", { name: "Overview" })).toBeNull()
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it.each([
    [{ kind: "not-found", status: 404 }, "No such digest"],
    [{ kind: "invalid", status: 400 }, "No such digest"],
  ])("tells an unknown digest: %j", async (failure, title) => {
    open(failing(failure))
    expect(await screen.findByRole("heading", { name: title })).toBeVisible()
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("tells a service that does not answer", async () => {
    open(failing({ kind: "terminal", status: 503 }))
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Channel Digests does not answer now."
    )
    expect(
      screen.getByRole("link", { name: "All channel digests" })
    ).toHaveAttribute("href", "/digests")
  })
})
