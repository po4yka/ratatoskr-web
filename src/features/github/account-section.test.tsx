import { fireEvent, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { components } from "@/api/generated/schema"
import { account, github, renderGithub } from "@/test/github-fixtures"
import { failing } from "@/test/library-fixtures"

type Account = components["schemas"]["GithubAccount"]
const open = (changes: Partial<Account> = {}) =>
  renderGithub("/github", {
    [github.account]: () => ({ ...account, ...changes }),
  })
const section = async () =>
  within(await screen.findByRole("region", { name: "Account" }))
const sync = async (name: string) =>
  within(
    (await (await section()).findByRole("heading", { name })).closest("li")!
  )

describe("the GitHub account", () => {
  it("names the account and what its token lacks", async () => {
    open()
    const here = await section()
    expect(await here.findByText("octo-reader")).toBeInTheDocument()
    expect(here.getByText("Connected")).toBeInTheDocument()
    expect(here.getByText(/lacks.*lists:write/i)).toBeInTheDocument()
  })

  it("says how each synchronization ended and what it left out", async () => {
    open()

    const starLists = await sync("Star lists")
    expect(starLists.getByText(/Failed/)).toBeInTheDocument()
    expect(
      starLists.getByText(/the star list “Everything” is too large/i)
    ).toBeInTheDocument()
    expect(starLists.getByText(/not brought up to date/i)).toHaveTextContent(
      /star lists/
    )
    expect(starLists.getByText(/no run has completed yet/i)).toBeVisible()
    const incremental = await sync("New stars")
    expect(incremental.getByText(/not brought up to date/i)).toHaveTextContent(
      /removed stars/
    )
    const full = await sync("All stars")
    expect(full.queryByText(/not brought up to date/i)).toBeNull()
  })

  it("says that a synchronization has not run", async () => {
    open({ syncs: { full: null, incremental: null, star_lists: null } })
    expect(
      (await sync("All stars")).getByText("No run has ended yet.")
    ).toBeInTheDocument()
  })

  it("says that GitHub refused the token and who replaces it", async () => {
    open({ status: "reauthorization_required" })
    const here = await section()
    expect(await here.findByText(/GitHub refused the token/)).toHaveTextContent(
      /reconnect-pat/
    )
    expect(here.queryByText("Connected")).toBeNull()
  })

  it("shows values that it does not know as they are", async () => {
    open({
      status: "paused_by_moon",
      syncs: {
        ...account.syncs,
        full: {
          ...account.syncs.full!,
          status: "abandoned",
          failure_code: "new_reason",
          left_out: ["gists"],
        },
      },
    })
    expect(
      await (await section()).findByText("paused_by_moon")
    ).toBeInTheDocument()
    const full = await sync("All stars")
    expect(full.getByText(/abandoned/)).toBeInTheDocument()
    expect(full.getByText(/new_reason/)).toBeInTheDocument()
    expect(full.getByText(/gists/)).toBeInTheDocument()
  })

  it("names the command of the operator when no account is connected", async () => {
    renderGithub("/github", {
      [github.account]: failing({ kind: "not-found", status: 404 }),
    })
    const here = await section()
    expect(await here.findByText("connect-pat")).toBeInTheDocument()
    expect(here.queryByRole("alert")).toBeNull()
    expect(screen.queryByRole("textbox")).toBeNull()
  })

  it("reads the account again after a failure", async () => {
    let works = false
    renderGithub("/github", {
      [github.account]: () =>
        works ? account : failing({ kind: "terminal", status: 503 })(),
    })
    const here = await section()
    await here.findByRole("alert")
    works = true
    fireEvent.click(here.getByRole("button", { name: "Try again" }))
    expect(await here.findByText("octo-reader")).toBeInTheDocument()
  })
})
