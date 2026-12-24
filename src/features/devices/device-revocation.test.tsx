import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  devices,
  failing,
  LAPTOP,
  renderDevices,
  routeOf,
} from "./devices-fixtures"

const DELETE = `DELETE /v1/devices/${LAPTOP}`

async function askToRevoke() {
  fireEvent.click(
    await screen.findByRole("button", { name: "Revoke Work laptop" })
  )
  return within(await screen.findByRole("alertdialog"))
}

const confirm = (dialog: Awaited<ReturnType<typeof askToRevoke>>) =>
  fireEvent.click(dialog.getByRole("button", { name: "Revoke the device" }))

describe("the revocation of a device", () => {
  it("names the device and the consequence, and sends nothing before the answer", async () => {
    const calls = renderDevices()

    const dialog = await askToRevoke()

    expect(dialog.getByText("Revoke Work laptop?")).toBeInTheDocument()
    expect(dialog.getByText(/signed out at once/i)).toBeInTheDocument()
    const keep = dialog.getByRole("button", { name: "Keep the device" })
    await waitFor(() => expect(keep).toHaveFocus())
    fireEvent.click(keep)
    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    )
    expect(calls.map(routeOf)).not.toContain(DELETE)
  })

  it("removes the device after the server confirmed, and moves the focus", async () => {
    const calls = renderDevices()

    confirm(await askToRevoke())

    const outcome = await screen.findByText("Work laptop is revoked.")
    expect(calls.map(routeOf)).toContain(DELETE)
    expect(
      screen.queryByRole("button", { name: "Revoke Work laptop" })
    ).not.toBeInTheDocument()
    await waitFor(() => expect(outcome).toHaveFocus())
  })

  it("claims nothing while the server is unreachable, and tries again", async () => {
    let online = false
    renderDevices({
      [DELETE]: () => {
        if (!online) throw { kind: "offline" }
      },
    })
    const dialog = await askToRevoke()

    confirm(dialog)
    expect(await dialog.findByRole("alert")).toHaveTextContent(
      /may still have access/i
    )
    expect(screen.getByText("Work laptop")).toBeInTheDocument()

    online = true
    fireEvent.click(dialog.getByRole("button", { name: "Try again" }))
    expect(
      await screen.findByText("Work laptop is revoked.")
    ).toBeInTheDocument()
  })

  it.each<[object, RegExp]>([
    [{ kind: "offline" }, /not known whether the device was revoked/i],
    [
      { kind: "terminal", status: 504 },
      /not known whether the device was revoked/i,
    ],
    [{ kind: "forbidden", status: 403 }, /^the device was not revoked/i],
  ])("says after %j only what it knows", async (failure, message) => {
    renderDevices({ [DELETE]: failing(failure) })
    const dialog = await askToRevoke()

    confirm(dialog)

    const alert = await dialog.findByRole("alert")
    expect(alert).toHaveTextContent(message)
    expect(alert).toHaveTextContent(/may still have access/i)
  })

  it("treats a device that the server no longer knows as gone", async () => {
    renderDevices({ [DELETE]: failing({ kind: "not-found", status: 404 }) })

    confirm(await askToRevoke())

    expect(
      await screen.findByText(
        "The server does not know Work laptop any more. It has no access."
      )
    ).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Revoke Work laptop" })
    ).not.toBeInTheDocument()
  })

  it("waits for the answer: the dialog stays and sends one request", async () => {
    const calls = renderDevices({
      [DELETE]: () => new Promise(() => undefined),
    })
    const dialog = await askToRevoke()

    confirm(dialog)
    const action = await dialog.findByRole("button", { name: "Revoking…" })
    expect(action).toBeDisabled()
    fireEvent.keyDown(action, { key: "Escape" })

    expect(screen.getByRole("alertdialog")).toBeInTheDocument()
    expect(calls.map(routeOf).filter((r) => r === DELETE)).toHaveLength(1)
  })

  it("does not bring the device back from a list that was asked for earlier", async () => {
    let answer: (list: unknown) => void = () => undefined
    let first = true
    renderDevices({
      "GET /v1/devices": () => {
        if (first) {
          first = false
          return { devices }
        }
        return new Promise((resolve) => (answer = resolve))
      },
    })
    await screen.findByText("Work laptop")
    fireEvent.click(screen.getByRole("button", { name: "Refresh the list" }))

    confirm(await askToRevoke())
    await screen.findByText("Work laptop is revoked.")
    answer({ devices })

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Refresh the list" })
      ).toBeEnabled()
    )
    expect(
      screen.queryByRole("button", { name: "Revoke Work laptop" })
    ).not.toBeInTheDocument()
  })
})
