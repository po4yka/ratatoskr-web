import { fireEvent, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  active,
  digests,
  inactive,
  operation,
  OPERATION,
  partial,
  renderDigests,
} from "@/test/digest-fixtures"
import { failing } from "@/test/library-fixtures"

describe("the operation of a digest", () => {
  const open = (
    changes: Parameters<typeof operation>[0],
    answers: Parameters<typeof renderDigests>[0] = {}
  ) =>
    renderDigests(
      {
        ...answers,
        [digests.operation]: () =>
          operation({ kind: "channel_digest.run", ...changes }),
      },
      `/operations/${OPERATION}`
    )

  it("says that there was nothing to digest", async () => {
    open({ stage: "no_sources" })
    expect(
      await screen.findByText(
        "Your channels had no post in the last 24 hours, so there is no digest."
      )
    ).toBeVisible()
    expect(
      screen.getByRole("link", { name: "All channel digests" })
    ).toHaveAttribute("href", "/digests")
  })

  it.each(["succeeded", "partially_succeeded"] as const)(
    "leads to the digest that it made when it %s",
    async (status) => {
      open({
        status,
        stage: "completed",
        results: [
          {
            result_kind: "channel_digest.result",
            target: `channel-digest-result:${partial.result_id}`,
          },
        ],
      })
      fireEvent.click(
        await screen.findByRole("link", { name: "Read the digest" })
      )
      expect(
        await screen.findByRole("heading", { name: "Frost ends the season" })
      ).toBeVisible()
    }
  )

  describe("for names that Telegram does not know", () => {
    const wrongNames: Parameters<typeof operation>[0] = {
      status: "failed",
      stage: "acquiring",
      errors: [
        {
          code: "channel_digest.channels_not_found",
          message: "Telegram has no public channel for one or more names.",
          retryable: false,
        },
      ],
    }
    const unknown = {
      ...active,
      read_state: "not_found",
      read_state_at: "2026-12-24T06:00:10Z",
    } as const

    it("names the channels that are on", async () => {
      open(wrongNames, {
        [digests.subscriptions]: () => ({
          subscriptions: [unknown, { ...unknown, ...inactive }, active],
        }),
      })
      expect(await screen.findByText(/^Correct @/)).toHaveTextContent(
        "Correct @garden_notes: switch it off, and add the channel by its right name."
      )
    })

    it.each<[string, () => unknown]>([
      ["does not name", () => ({ subscriptions: [active] })],
      ["does not answer", failing({ kind: "terminal", status: 503 })],
    ])("still says what to do when the service %s", async (_, answer) => {
      open(wrongNames, { [digests.subscriptions]: answer })
      expect(
        await screen.findByText(
          "Correct the names on the page of the channel digests."
        )
      ).toBeVisible()
    })
  })

  it("shows why a digest is partial", async () => {
    open({
      status: "partially_succeeded",
      stage: "completed",
      warnings: [
        {
          code: "channel_digest.acquisition_incomplete",
          message: "Not every channel could be read.",
          retryable: false,
        },
      ],
    })
    expect(
      await screen.findByText("Not every channel could be read.")
    ).toBeVisible()
    expect(screen.queryByText(/capture/i)).toBeNull()
  })
})
