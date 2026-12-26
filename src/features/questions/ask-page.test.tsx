import { fireEvent, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import { failing } from "@/test/library-fixtures"
import {
  answered,
  off,
  queued,
  questions,
  renderQuestions,
} from "@/test/question-fixtures"

const asked = (calls: GatewayRequest[]) =>
  calls.filter(({ method }) => method === "POST")
const keyOf = ({ headers }: GatewayRequest) => headers?.["Idempotency-Key"]

async function type(question: string) {
  fireEvent.change(await screen.findByLabelText("Your question"), {
    target: { value: question },
  })
}
const send = () =>
  fireEvent.click(screen.getByRole("button", { name: "Ask the library" }))

describe("a question to the library", () => {
  it("is sent without its outer spaces and opens its own page", async () => {
    const calls = renderQuestions()
    await type("  How does clay hold the cold? ")
    fireEvent.click(screen.getByRole("checkbox", { name: "Notes" }))
    send()
    expect(
      await screen.findByRole("heading", { level: 1, name: queued.question })
    ).toBeVisible()
    expect(window.location.pathname).toBe(`/ask/${queued.question_id}`)
    expect(asked(calls)).toHaveLength(1)
    expect(asked(calls)[0].body).toEqual({
      question: "How does clay hold the cold?",
      families: ["note"],
    })
    expect(keyOf(asked(calls)[0])).toBeTruthy()
  })

  it("asks about all kinds of sources without a choice", async () => {
    const calls = renderQuestions()
    await type("Why?")
    send()
    await screen.findByRole("heading", { level: 1, name: queued.question })
    expect(asked(calls)[0].body).toEqual({ question: "Why?", families: [] })
  })

  it("keeps the key after an unclear outcome, and takes another for another question", async () => {
    const calls = renderQuestions({
      [questions.ask]: failing({ kind: "terminal", status: 504 }),
    })
    await type("Why?")
    send()
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /not known whether the question was asked.*not asked twice/
    )
    send()
    await expect.poll(() => asked(calls).length).toBe(2)
    await screen.findByRole("alert")
    await type("Why not?")
    send()
    await expect.poll(() => asked(calls).length).toBe(3)
    const [first, second, third] = asked(calls).map(keyOf)
    expect(second).toBe(first)
    expect(third).not.toBe(first)
  })

  it("does not send an empty question", async () => {
    const calls = renderQuestions()
    await type("   ")
    send()
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Write a question first."
    )
    expect(asked(calls)).toHaveLength(0)
  })

  it.each([
    [
      { status: 429, code: "platform.library.open_question_limit_reached" },
      "5 of your questions wait for an answer. Ask again when one of them has ended.",
    ],
    [
      {
        status: 429,
        code: "platform.limit.rate_exceeded",
        retryAfterSeconds: 20,
      },
      "There were too many requests from your account. Try again in 20 seconds.",
    ],
  ])("says why a question was not taken: %#", async (failure, words) => {
    renderQuestions({
      [questions.ask]: failing({ kind: "terminal", ...failure }),
    })
    await type("Why?")
    send()
    expect(await screen.findByText(words)).toBeVisible()
    expect(screen.getByLabelText("Your question")).toHaveValue("Why?")
  })
})

describe("the questions of the user", () => {
  it("leads to each question, with its state", async () => {
    renderQuestions()
    const list = within(await screen.findByRole("list", { name: "Questions" }))
    expect(list.getByRole("link", { name: answered.question })).toHaveAttribute(
      "href",
      `/ask/${answered.question_id}`
    )
    expect(list.getByText(/^Answered/)).toBeVisible()
  })

  it("shortens a long question in the list", async () => {
    renderQuestions({
      [questions.list]: () => ({
        items: [{ ...answered, question: "why ".repeat(200) }],
      }),
    })
    const list = within(await screen.findByRole("list", { name: "Questions" }))
    const name = list.getByRole("link").textContent
    expect(name).toMatch(/…$/)
    expect(name.length).toBeLessThan(130)
  })

  it("loads more with the cursor", async () => {
    const calls = renderQuestions({
      [questions.list]: ({ query }) =>
        query?.cursor === "next"
          ? { items: [{ ...queued, question_id: "2", question: "Older?" }] }
          : { items: [answered], next_cursor: "next" },
    })
    fireEvent.click(await screen.findByRole("button", { name: "Load more" }))
    expect(await screen.findByRole("link", { name: "Older?" })).toBeVisible()
    expect(calls.at(-1)?.query).toEqual({ limit: 20, cursor: "next" })
  })

  it("divides no question from a failure", async () => {
    renderQuestions({ [questions.list]: () => ({ items: [] }) })
    expect(await screen.findByText("You have asked nothing yet.")).toBeVisible()
  })

  it("says that the user is offline, with a way to try again", async () => {
    renderQuestions({ [questions.list]: failing({ kind: "offline" }) })
    expect(await screen.findByText(/You are offline/)).toBeVisible()
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible()
    expect(screen.queryByText("You have asked nothing yet.")).toBeNull()
  })

  it("stay when the installation takes no questions", async () => {
    renderQuestions(off)
    expect(
      await screen.findByText(/This installation takes no questions now/)
    ).toBeVisible()
    expect(
      await screen.findByRole("link", { name: answered.question })
    ).toBeVisible()
    expect(screen.queryByLabelText("Your question")).toBeNull()
    expect(screen.queryByRole("link", { name: "Ask" })).toBeNull()
  })

  it("have an entry in the navigation with the capability", async () => {
    renderQuestions()
    expect(await screen.findByRole("link", { name: "Ask" })).toHaveAttribute(
      "href",
      "/ask"
    )
  })
})
