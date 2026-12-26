import { act, fireEvent, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import {
  answered,
  queued,
  questions,
  renderQuestion,
  type Question,
} from "@/test/question-fixtures"

const reads = (calls: GatewayRequest[]) =>
  calls.filter(({ path }) => path.endsWith(queued.question_id)).length
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const later = () => screen.queryByText(/The answer comes later/)

afterEach(() => vi.useRealTimers())

describe("a question that waits for its answer", () => {
  const start = async (answer: () => unknown) => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const calls = renderQuestion({ [questions.one]: answer })
    await screen.findByText("Waiting for its turn.")
    return calls
  }

  it("is read every 2 seconds until it has ended", async () => {
    let now: Question = queued
    const calls = await start(() => now)
    now = { ...queued, state: "running" }
    await pass(2000)
    expect(screen.getByText("Looking in your library.")).toBeVisible()
    now = answered
    await pass(2000)
    expect(screen.getByRole("list", { name: "Statements" })).toBeVisible()
    const read = reads(calls)
    await pass(20_000)
    expect(reads(calls)).toBe(read)
  })

  it("stops after 2 minutes, and then reads once when the user looks", async () => {
    let now: Question = queued
    const calls = await start(() => now)
    await pass(110_000)
    expect(later()).toBeNull()
    await pass(15_000)
    expect(later()).toBeVisible()
    const read = reads(calls)
    await pass(60_000)
    expect(reads(calls)).toBe(read)

    fireEvent.click(screen.getByRole("button", { name: "Look again" }))
    await pass(10_000)
    expect(reads(calls)).toBe(read + 1)
    expect(later()).toBeVisible()

    now = answered
    fireEvent.focus(window)
    await pass(100)
    expect(reads(calls)).toBe(read + 2)
    expect(screen.getByRole("list", { name: "Statements" })).toBeVisible()
  })

  it("keeps what stands and says so when a read fails", async () => {
    let fails = false
    await start(() => {
      if (fails) throw { kind: "offline" }
      return queued
    })
    fails = true
    await pass(2000)
    expect(screen.getByText(/You are offline/)).toBeVisible()
    expect(screen.getByText("Waiting for its turn.")).toBeVisible()
    fails = false
    await pass(2000)
    expect(screen.queryByText(/You are offline/)).toBeNull()
  })

  it("waits as long as the server asks for", async () => {
    let isLimited = false
    const calls = await start(() => {
      if (isLimited)
        throw { kind: "terminal", status: 429, retryAfterSeconds: 30 }
      return queued
    })
    isLimited = true
    await pass(2000)
    const read = reads(calls)
    await pass(28_000)
    expect(reads(calls)).toBe(read)
    await pass(3000)
    expect(reads(calls)).toBe(read + 1)
  })

  it("goes away when it was deleted elsewhere", async () => {
    let isThere = true
    await start(() => {
      if (!isThere) throw { kind: "not-found", status: 404 }
      return queued
    })
    isThere = false
    await pass(2000)
    expect(
      screen.getByRole("heading", { name: "No such question" })
    ).toBeVisible()
  })
})
