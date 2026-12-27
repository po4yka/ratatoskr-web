import { fireEvent, render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { GatewayProvider } from "@/api/gateway/context"
import { gatewayOf } from "@/test/app-harness"
import { github, renderGithub, repository } from "@/test/github-fixtures"
import { failing, type Answers } from "@/test/library-fixtures"
import { SourceReturn } from "./source-return"

const ID = "018f0000-0000-7000-8000-00000000e001"
const RETURN = `POST /v1/library/sources/repository/${repository.source_id}/return`
const removed = failing({
  kind: "not-found",
  status: 404,
  code: "platform.library.source_removed",
})
const open = (answers: Answers) =>
  renderGithub(`/github/${repository.id}`, {
    [github.repository]: () => repository,
    [github.analysis]: removed,
    ...answers,
  })

async function bringBack() {
  fireEvent.click(await screen.findByRole("button", { name: "Bring back…" }))
  const question = await screen.findByRole("alertdialog")
  expect(question).toHaveTextContent(/paid call/i)
  expect(question).toHaveTextContent(/tags and highlights.*do not come back/i)
  fireEvent.click(within(question).getByRole("button", { name: "Bring back" }))
}

describe("a source that was deleted from the library", () => {
  it("says so and not that it has no analysis", async () => {
    open({})
    expect(
      await screen.findByText(/you deleted this source from the library/i)
    ).toBeVisible()
    expect(screen.queryByText(/no analysis of this source/i)).toBeNull()
  })

  it.each([
    ["requested", /is being analysed/i],
    ["not_available", /track the repository/i],
    ["source_gone", /does not have this source any more/i],
    ["when_changed", /when its content changes/i],
    ["waiting", /asks it again for a day/i],
    ["later_state", /came back/i],
  ])("tells what the answer %s means", async (state, text) => {
    open({ [RETURN]: () => ({ state }) })
    await bringBack()
    expect(await screen.findByText(text)).toBeVisible()
    expect(screen.queryByRole("button", { name: "Bring back…" })).toBeNull()
  })

  it("keeps the question open when the service does not answer", async () => {
    open({ [RETURN]: failing({ kind: "terminal", status: 503 }) })
    await bringBack()
    expect(await screen.findByRole("alert")).toHaveTextContent(/not known/i)
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible()
  })

  it.each([
    ["note", /login of the vault.+folder.+smaller/i],
    ["social", /connect the account.+text of the post is not here yet/i],
    ["ai_archive_conversation", /archive gives no text for it.+too large/i],
    ["ai_archive_project", /archive gives no text for it.+too large/i],
  ] as const)("says what keeps a %s away", async (family, text) => {
    render(
      <GatewayProvider
        gateway={gatewayOf(() => Promise.resolve({ state: "not_available" }))}
      >
        <SourceReturn family={family} sourceId={ID} />
      </GatewayProvider>
    )
    await bringBack()
    expect(await screen.findByRole("status")).toHaveTextContent(text)
  })
})
