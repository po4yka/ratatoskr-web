import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  devices,
  failing,
  oldPhone,
  renderDevices,
  routeOf,
} from "./devices-fixtures"

const LIST = "GET /v1/devices"
const list = () => screen.findByRole("list", { name: "Paired devices" })
const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }))

describe("the list of paired devices", () => {
  it("names each device, its kind and when it was used", async () => {
    renderDevices()

    const [laptop, phone] = within(await list()).getAllByRole("listitem")
    expect(laptop).toHaveTextContent("Work laptop")
    expect(laptop).toHaveTextContent("Browser extension")
    expect(
      Array.from(laptop.querySelectorAll("time"), (time) => time.dateTime)
    ).toEqual(["2026-12-20T09:00:00Z", "2026-12-23T09:00:00Z"])
    expect(phone).toHaveTextContent("Mobile app without a name")
    expect(phone).toHaveTextContent(/last use: not yet/i)
  })

  it("shows a kind that this client does not know as the server sent it", async () => {
    renderDevices({
      [LIST]: () => ({ devices: [{ ...oldPhone, kind: "e_reader" }] }),
    })

    expect(await list()).toHaveTextContent("e_reader")
  })

  it("says that no device is paired", async () => {
    renderDevices({ [LIST]: () => ({ devices: [], next_cursor: null }) })

    expect(await screen.findByText("No device is paired.")).toBeInTheDocument()
  })

  it("does not take a failure for an empty list, and tries again", async () => {
    let online = false
    renderDevices({
      [LIST]: () => {
        if (!online) throw { kind: "offline" }
        return { devices }
      },
    })

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /you are offline/i
    )
    expect(screen.queryByText("No device is paired.")).not.toBeInTheDocument()

    online = true
    press("Try again")
    expect(await list()).toHaveTextContent("Work laptop")
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("keeps the devices that it has when the next page fails", async () => {
    let answers = false
    const calls = renderDevices({
      [LIST]: ({ query }) => {
        if (query?.cursor !== "page-2")
          return { devices, next_cursor: "page-2" }
        if (!answers) throw { kind: "terminal", status: 504 }
        return { devices: [oldPhone], next_cursor: null }
      },
    })
    await list()

    press("Load more devices")
    expect(await screen.findByRole("alert")).toHaveTextContent(/in time/i)
    expect(await list()).toHaveTextContent("Work laptop")

    answers = true
    press("Load more devices")
    await waitFor(async () =>
      expect(await list()).toHaveTextContent("Old phone")
    )
    expect(await list()).toHaveTextContent("Work laptop")
    expect(
      screen.queryByRole("button", { name: "Load more devices" })
    ).not.toBeInTheDocument()
    expect(calls.map(routeOf).filter((route) => route === LIST)).toHaveLength(3)
  })

  it("shows a device that has paired since, on request", async () => {
    let paired = false
    renderDevices({
      [LIST]: () => ({ devices: paired ? [oldPhone, ...devices] : devices }),
    })
    await list()

    paired = true
    press("Refresh the list")

    await waitFor(async () =>
      expect(await list()).toHaveTextContent("Old phone")
    )
    expect(screen.getByText("The list is up to date.")).toBeInTheDocument()
  })

  it("says when a refresh fails, and keeps the list", async () => {
    let answer: () => unknown = () => ({ devices })
    renderDevices({ [LIST]: () => answer() })
    await list()

    answer = failing({ kind: "offline" })
    press("Refresh the list")

    expect(await screen.findByRole("alert")).toHaveTextContent(/offline/i)
    expect(await list()).toHaveTextContent("Work laptop")
  })
})
