import { act, fireEvent, screen, waitFor, within } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { NOW } from "@/auth/provider-fixtures"
import { CODE, failing, renderDevices, routeOf } from "./devices-fixtures"

const CREATE = "POST /v1/devices/pairing-codes"
const EXTENSION = "Pair the browser extension"
const MOBILE = "Pair the mobile app"

async function create(name = EXTENSION) {
  fireEvent.click(await screen.findByRole("button", { name }))
}
const shown = (name = "Code for the browser extension") =>
  screen.findByRole("region", { name })

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("a pairing code", () => {
  it.each([
    { client: "the browser extension", kind: "browser_extension" },
    { client: "the mobile app", kind: "mobile" },
  ])("for $client pins the kind and is shown", async ({ client, kind }) => {
    const calls = renderDevices()

    await create(`Pair ${client}`)

    const panel = await shown(`Code for ${client}`)
    expect(within(panel).getByText(CODE)).toBeInTheDocument()
    expect(panel.querySelector("time")?.dateTime).toBe("2026-12-24T00:10:00Z")
    expect(panel).toHaveTextContent(/works once/i)
    expect(calls.find((call) => routeOf(call) === CREATE)?.body).toEqual({
      expected_kind: kind,
    })
    await waitFor(() =>
      expect(within(panel).getByRole("heading")).toHaveFocus()
    )
  })

  it("warns before it exists that the holder gets access", async () => {
    renderDevices()

    expect(
      await screen.findByText(/whoever enters the code gets access/i)
    ).toBeInTheDocument()
  })

  it("stays out of the storage and the address", async () => {
    renderDevices()
    await create()
    await shown()

    const kept = [localStorage, sessionStorage].map((s) =>
      JSON.stringify({ ...s })
    )
    expect([...kept, window.location.href].join()).not.toContain(CODE)
  })

  it("replaces the code before it, and sends one request at a time", async () => {
    let answer: (issued: unknown) => void = () => undefined
    let first = true
    const calls = renderDevices({
      [CREATE]: () => {
        if (!first) return new Promise((resolve) => (answer = resolve))
        first = false
        return { code: CODE, expires_at: "2026-12-24T00:10:00Z" }
      },
    })
    await create()
    await shown()

    await create(MOBILE)
    await create(EXTENSION)
    expect(screen.queryByText(CODE)).not.toBeInTheDocument()
    expect(calls.map(routeOf).filter((r) => r === CREATE)).toHaveLength(2)

    answer({ code: "second-code", expires_at: "2026-12-24T00:11:00Z" })
    expect(await shown("Code for the mobile app")).toHaveTextContent(
      "second-code"
    )
  })

  it.each([
    [{ kind: "terminal", status: 429 }, /try again in a minute/i],
    [
      { kind: "terminal", status: 429, retryAfterSeconds: 7 },
      /try again in 7 seconds/i,
    ],
    [{ kind: "offline" }, /no answer.*not known whether a code was created/i],
    [
      { kind: "terminal", status: 504 },
      /no answer.*not known whether a code was created/i,
    ],
    [{ kind: "invalid", status: 400 }, /no code was created/i],
  ])("explains the failure %j and shows no code", async (failure, message) => {
    renderDevices({ [CREATE]: failing(failure) })

    await create()

    expect(await screen.findByRole("alert")).toHaveTextContent(message)
    expect(
      screen.queryByRole("region", { name: /^code for/i })
    ).not.toBeInTheDocument()
  })
})

describe("the use of a pairing code", () => {
  it("copies the code", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } })
    renderDevices()
    await create()
    const panel = within(await shown())

    fireEvent.click(panel.getByRole("button", { name: "Copy the code" }))

    expect(await panel.findByText("The code is copied.")).toBeInTheDocument()
    expect(writeText).toHaveBeenCalledWith(CODE)
  })

  it("says so when the browser does not copy", async () => {
    vi.stubGlobal("navigator", { ...navigator, clipboard: undefined })
    renderDevices()
    await create()
    const panel = within(await shown())

    fireEvent.click(panel.getByRole("button", { name: "Copy the code" }))

    expect(
      await panel.findByText(/select the code and copy it/i)
    ).toBeInTheDocument()
  })

  it("says when the time of the code has passed", async () => {
    vi.useFakeTimers({
      now: NOW,
      toFake: ["setTimeout", "clearTimeout", "Date"],
      shouldAdvanceTime: true,
    })
    renderDevices()
    await create()
    const panel = await shown()
    expect(panel).not.toHaveTextContent(/has passed/i)

    act(() => vi.advanceTimersByTime(10 * 60 * 1000))

    // The effect that sets the timer can run after the panel is there, even after
    // the clock moved. The code is over in both cases, so the test waits for that.
    expect(
      await within(panel).findByText(/this time has passed/i)
    ).toBeInTheDocument()
  })
})
