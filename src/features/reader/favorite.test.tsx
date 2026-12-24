import { fireEvent, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import {
  ANALYSIS,
  analysis,
  failing,
  renderLibrary,
  routes,
  type Answers,
} from "@/test/library-fixtures"

const open = (answers?: Answers) =>
  renderLibrary(`/documents/${ANALYSIS}`, answers)
const button = (name: string) => screen.findByRole("button", { name })
const bodies = (calls: GatewayRequest[]) =>
  calls.filter(({ method }) => method === "PUT").map(({ body }) => body)

beforeEach(() => localStorage.clear())

describe("the favorite", () => {
  it("adds the document and removes it again", async () => {
    const calls = open()

    expect(await screen.findByText("Not a favorite")).toBeInTheDocument()
    fireEvent.click(await button("Add to favorites"))
    expect(await screen.findByText("Added to favorites.")).toBeInTheDocument()
    fireEvent.click(await button("Remove from favorites"))
    expect(
      await screen.findByText("Removed from favorites.")
    ).toBeInTheDocument()

    expect(bodies(calls)).toEqual([{ favorite: true }, { favorite: false }])
  })

  it("starts from the state that the server knows", async () => {
    open({ [routes.analysis]: () => ({ ...analysis, favorite: true }) })

    expect(await button("Remove from favorites")).toBeInTheDocument()
    expect(screen.getByText("Favorite")).toBeInTheDocument()
  })

  it("sends one change for two quick clicks", async () => {
    let answer!: (favorite: unknown) => void
    const calls = open({
      [routes.favorite]: () => new Promise((resolve) => (answer = resolve)),
    })

    const add = await button("Add to favorites")
    fireEvent.click(add)
    fireEvent.click(add)
    answer({ favorite: true })

    expect(await button("Remove from favorites")).toBeInTheDocument()
    expect(bodies(calls)).toEqual([{ favorite: true }])
  })

  it("keeps the last known state after a failure and asks for the same again", async () => {
    let works = false
    const calls = open({
      [routes.favorite]: ({ body }) =>
        works ? body : failing({ kind: "offline" })(),
    })

    fireEvent.click(await button("Add to favorites"))
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /not known whether the favorite was changed/i
    )
    expect(screen.getByText("Not a favorite")).toBeInTheDocument()

    works = true
    fireEvent.click(await button("Add to favorites"))
    expect(await screen.findByText("Added to favorites.")).toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(bodies(calls)).toEqual([{ favorite: true }, { favorite: true }])
  })

  it("shows what the server stored, not what was asked for", async () => {
    open({ [routes.favorite]: () => ({ favorite: false }) })

    fireEvent.click(await button("Add to favorites"))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The favorite was not changed."
    )
    expect(screen.getByText("Not a favorite")).toBeInTheDocument()
  })
})
