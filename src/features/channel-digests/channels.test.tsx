import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import {
  active,
  digests,
  inactive,
  operation,
  OPERATION,
  renderDigests,
  type Subscription,
} from "@/test/digest-fixtures"
import { failing } from "@/test/library-fixtures"

const accepted = () => ({ operation_id: OPERATION, status: "accepted" })
const writes = (calls: GatewayRequest[]) =>
  calls.filter(({ method }) => method === "PUT")
const keyOf = (call: GatewayRequest) => call.headers?.["Idempotency-Key"]

async function add(name: string) {
  fireEvent.change(await screen.findByLabelText("Public channel"), {
    target: { value: name },
  })
  fireEvent.click(screen.getByRole("button", { name: "Add the channel" }))
}

describe("the channels of the digest", () => {
  it("lists them, with the way to each at Telegram", async () => {
    renderDigests()
    const list = within(await screen.findByRole("list", { name: "Channels" }))
    expect(list.getByRole("link", { name: "@garden_notes" })).toHaveAttribute(
      "href",
      "https://t.me/garden_notes"
    )
    const row = within(list.getByText("@old_news").closest("li")!)
    expect(row.getByText("Not in new digests")).toBeInTheDocument()
  })

  it.each(["garden_notes", " @Garden_Notes ", "https://t.me/garden_notes/"])(
    "adds a channel by its name or its address: %j",
    async (typed) => {
      let list: Subscription[] = []
      const calls = renderDigests({
        [digests.subscriptions]: () => ({ subscriptions: list }),
        [digests.set("garden_notes")]() {
          list = [active]
          return accepted()
        },
      })
      expect(await screen.findByText("You have no channel.")).toBeVisible()
      await add(typed)

      expect(await screen.findByText("@garden_notes is on.")).toBeVisible()
      expect(
        await screen.findByRole("link", { name: "@garden_notes" })
      ).toBeVisible()
      const [write] = writes(calls)
      expect(write.body).toEqual({ desired_state: "active" })
      expect(keyOf(write)).toBeTruthy()
    }
  )

  it.each(["abcd", "1channel", "https://t.me/+AbCdEf", "t.me/c/123/4", "a b"])(
    "sends nothing for what is no public name: %j",
    async (typed) => {
      const calls = renderDigests()
      await add(typed)
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Enter the name of a public channel"
      )
      expect(screen.getByLabelText("Public channel")).toBeInvalid()
      expect(writes(calls)).toHaveLength(0)
    }
  )
})

describe("a change of a channel", () => {
  it("says that it is on its way, and takes no second one", async () => {
    const calls = renderDigests({
      [digests.set("old_news")]: () => new Promise(() => {}),
    })
    const press = await screen.findByRole("button", {
      name: "Switch on @old_news",
    })
    fireEvent.click(press)
    expect(await screen.findByText("Sending the change")).toBeVisible()
    fireEvent.click(press)
    expect(writes(calls)).toHaveLength(1)
  })

  it("switches a channel off, and waits for the service to say so", async () => {
    let list = [active]
    let status: "running" | "succeeded" = "running"
    const calls = renderDigests({
      [digests.subscriptions]: () => ({ subscriptions: list }),
      [digests.set("garden_notes")]: accepted,
      [digests.operation]: () =>
        operation({
          status,
          status_changed_at: `2026-12-25T00:00:0${status === "running" ? 1 : 2}Z`,
        }),
    })
    fireEvent.click(
      await screen.findByRole("button", { name: "Switch off @garden_notes" })
    )
    expect(
      await screen.findByText("Waiting until @garden_notes is off.")
    ).toBeVisible()
    expect(writes(calls)[0].body).toEqual({ desired_state: "inactive" })

    status = "succeeded"
    list = [{ ...active, enabled: false }]
    expect(
      await screen.findByText("@garden_notes is off.", {}, { timeout: 5000 })
    ).toBeVisible()
    expect(
      await screen.findByRole("button", { name: "Switch on @garden_notes" })
    ).toBeVisible()
  }, 10000)

  it("shows why the service refused a channel", async () => {
    renderDigests({
      [digests.set("old_news")]: accepted,
      [digests.operation]: () =>
        operation({
          status: "failed",
          stage: "rejected",
          errors: [
            {
              code: "channel_digest.subscription_limit_reached",
              message: "At most 20 channels can be on.",
              retryable: false,
            },
          ],
        }),
    })
    fireEvent.click(
      await screen.findByRole("button", { name: "Switch on @old_news" })
    )
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "@old_news did not change. At most 20 channels can be on."
    )
  })

  it("sends the same key again after a lost answer", async () => {
    let lost = true
    const calls = renderDigests({
      [digests.set("old_news")]() {
        if (lost) throw { kind: "offline" }
        return accepted()
      },
    })
    const press = async () =>
      fireEvent.click(
        await screen.findByRole("button", { name: "Switch on @old_news" })
      )
    await press()
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "it is not known whether @old_news changed"
    )
    lost = false
    await press()
    await waitFor(() => expect(writes(calls)).toHaveLength(2))
    const [first, second] = writes(calls).map(keyOf)
    expect(second).toBe(first)
  })

  it("says that the service does not answer, and tries again", async () => {
    let down = true
    renderDigests({
      [digests.subscriptions]: () =>
        down
          ? failing({ kind: "terminal", status: 503 })()
          : { subscriptions: [inactive] },
    })
    const alert = await screen.findByText(
      "Channel Digests does not answer now. Try again in a moment."
    )
    expect(screen.queryByText("You have no channel.")).toBeNull()
    down = false
    fireEvent.click(
      within(alert.closest<HTMLElement>("[role=alert]")!).getByRole("button")
    )
    expect(await screen.findByText("@old_news")).toBeVisible()
  })
})
