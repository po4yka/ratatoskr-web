import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  failing,
  laptop,
  LAPTOP,
  renderPasskeys,
  routeOf,
  type Answers,
} from "./passkeys-fixtures"

const LIST = "GET /v1/passkeys"
const DELETE = `DELETE /v1/passkeys/${LAPTOP}`
const noPasskeys: Answers = {
  "GET /v1/capabilities": () => ({ capabilities: [], services: [] }),
}

async function askToRemove() {
  fireEvent.click(
    await screen.findByRole("button", { name: "Remove Work laptop" })
  )
  return within(await screen.findByRole("alertdialog"))
}
const confirm = (dialog: Awaited<ReturnType<typeof askToRemove>>) =>
  fireEvent.click(dialog.getByRole("button", { name: "Remove the passkey" }))

describe("the list of passkeys", () => {
  it("shows the name and when it was added and used", async () => {
    renderPasskeys()

    const row = (await screen.findByText("Work laptop")).closest("li")!
    const times = [...row.querySelectorAll("time")].map((time) => time.dateTime)
    expect(times).toEqual(["2026-12-20T09:00:00Z", "2026-12-23T09:00:00Z"])
  })

  it("says that there is none", async () => {
    renderPasskeys({ [LIST]: () => ({ passkeys: [] }) })

    expect(await screen.findByText(/you have no passkey/i)).toBeInTheDocument()
  })

  it("never shows a failure as an empty list, and tries again", async () => {
    let online = false
    renderPasskeys({
      [LIST]: () => {
        if (!online) throw { kind: "offline" }
        return { passkeys: [] }
      },
    })

    expect(await screen.findByRole("alert")).toHaveTextContent(/offline/i)
    expect(screen.queryByText(/you have no passkey/i)).not.toBeInTheDocument()

    online = true
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(await screen.findByText(/you have no passkey/i)).toBeInTheDocument()
  })

  it("is not there in a deployment without passkeys", async () => {
    const calls = renderPasskeys(noPasskeys)

    expect(
      await screen.findByText(/not available in this deployment/i)
    ).toBeInTheDocument()
    expect(calls.map(routeOf)).not.toContain(LIST)
  })

  it.each<[Answers, number]>([
    [{}, 1],
    [noPasskeys, 0],
  ])(
    "is in the account menu only with the capability",
    async (answers, count) => {
      renderPasskeys(answers, "/devices")
      await screen.findByRole("heading", { name: "Devices", level: 1 })

      fireEvent.click(screen.getByRole("button", { name: "Account" }))

      await screen.findByRole("menuitem", { name: "Devices" })
      expect(
        screen.queryAllByRole("menuitem", { name: "Passkeys" })
      ).toHaveLength(count)
    }
  )
})

describe("the removal of a passkey", () => {
  it("names the passkey and the consequence, and the safe answer has the focus", async () => {
    const calls = renderPasskeys()

    const dialog = await askToRemove()

    expect(dialog.getByText("Remove Work laptop?")).toBeInTheDocument()
    expect(dialog.getByText(/sessions.*stay open/i)).toBeInTheDocument()
    expect(dialog.getByText(/code from the bot/i)).toBeInTheDocument()
    await waitFor(() =>
      expect(
        dialog.getByRole("button", { name: "Keep the passkey" })
      ).toHaveFocus()
    )
    expect(calls.map(routeOf)).not.toContain(DELETE)
  })

  it.each<[string, Answers[string]]>([
    ["Work laptop is removed.", () => undefined],
    [
      "The server does not know Work laptop any more. It signs nobody in.",
      failing({
        kind: "not-found",
        status: 404,
        code: "platform.resource.not_found",
      }),
    ],
  ])("ends with: %s", async (text, answer) => {
    let passkeys = [laptop]
    renderPasskeys({
      [LIST]: () => ({ passkeys }),
      [DELETE](request) {
        passkeys = []
        return answer(request)
      },
    })

    confirm(await askToRemove())

    const outcome = await screen.findByText(text)
    await waitFor(() => expect(outcome).toHaveFocus())
    expect(
      screen.queryByRole("button", { name: "Remove Work laptop" })
    ).not.toBeInTheDocument()
  })

  it.each<object>([
    { kind: "forbidden", status: 403 },
    // The deployment lost its passkeys: that is not the end of this one.
    { kind: "not-found", status: 404, code: "platform.route.not_found" },
  ])("claims nothing after %j", async (failure) => {
    renderPasskeys({ [DELETE]: failing(failure) })
    const dialog = await askToRemove()

    confirm(dialog)

    expect(await dialog.findByRole("alert")).toHaveTextContent(
      /may still sign you in/i
    )
    expect(screen.getByText("Work laptop")).toBeInTheDocument()
  })

  it.each<object>([{ kind: "offline" }, { kind: "terminal", status: 504 }])(
    "does not know the outcome after %j",
    async (failure) => {
      renderPasskeys({ [DELETE]: failing(failure) })
      const dialog = await askToRemove()

      confirm(dialog)

      expect(await dialog.findByRole("alert")).toHaveTextContent(
        /not known whether the passkey was removed.*may still sign you in/i
      )
    }
  )
})
