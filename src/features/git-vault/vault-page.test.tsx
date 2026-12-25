import { screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { capabilitiesWith } from "@/test/github-fixtures"
import { failing } from "@/test/library-fixtures"
import { mirror, mirrors, renderVault, vault } from "@/test/vault-fixtures"

const [wiki] = mirrors.items
const list = async (name: string) =>
  within(await screen.findByRole("list", { name }))
const only = (changes: object) => ({
  [vault.mirrors]: () => ({
    items: [{ ...mirror, ...changes }],
    next_cursor: null,
  }),
})
const timesIn = (element: HTMLElement) =>
  [...element.querySelectorAll("time")].map(({ dateTime }) => dateTime)

describe("the mirrors", () => {
  it("shows the age of the last checked snapshot and not of the last fetch", async () => {
    renderVault("/vault")
    const row = (await list("Mirrors")).getAllByRole("listitem")[1]
    expect(
      within(row).getByRole("link", { name: "acme/widget-1" })
    ).toHaveAttribute("href", `/vault/${mirror.mirror_id}`)
    expect(row).toHaveTextContent(/Last backup/)
    expect(timesIn(row)).toEqual([mirror.last_verified_snapshot?.created_at])
    expect(row).toHaveTextContent(/Healthy/)
  })

  it("says that a fetched mirror without a checked snapshot has no backup", async () => {
    renderVault("/vault", only({ last_verified_snapshot: null }))
    const row = (await list("Mirrors")).getByRole("listitem")
    expect(row).toHaveTextContent(
      "No backup yet: no snapshot has passed its check."
    )
    expect(timesIn(row)).toEqual([])
  })

  it("explains a problem in a sentence, and names a wiki", async () => {
    renderVault("/vault")
    const row = (await list("Mirrors")).getAllByRole("listitem")[0]
    expect(
      within(row).getByRole("link", { name: "Wiki of acme/widget-1" })
    ).toHaveAttribute("href", `/vault/${wiki.mirror_id}`)
    expect(row).toHaveTextContent(/Has a problem/)
    expect(row).toHaveTextContent("GitHub did not answer. Vault tries again.")
  })

  it("explains also a problem that it does not know", async () => {
    renderVault(
      "/vault",
      only({ state: "degraded", failure_code: "vault.moon.eclipsed" })
    )
    expect(
      (await list("Mirrors")).getByText(
        "Vault could not finish the last backup (vault.moon.eclipsed)."
      )
    ).toBeInTheDocument()
  })

  it("does not call a mirror that is no longer updated a problem", async () => {
    renderVault(
      "/vault",
      only({
        state: "excluded",
        full_name: null,
        policy: { ...mirror.policy, level: "none" },
      })
    )
    const row = (await list("Mirrors")).getByRole("listitem")
    expect(row).toHaveTextContent(
      "Vault keeps this mirror and no longer updates it."
    )
    expect(row).toHaveTextContent(/A repository without a name/)
    expect(row).not.toHaveTextContent(/problem|fail/i)
  })

  it("shows no old problem of a mirror that is no longer updated", async () => {
    renderVault(
      "/vault",
      only({
        state: "degraded",
        failure_code: "vault.auth.required",
        policy: { ...mirror.policy, level: "none" },
      })
    )
    const row = (await list("Mirrors")).getByRole("listitem")
    expect(row).toHaveTextContent(/no longer updates it/)
    expect(row).not.toHaveTextContent(/GitHub asks for a login/)
  })

  it.each([
    ["deleting", "Is being deleted"],
    ["deleted", "Deleted"],
  ])("does not say that it keeps a mirror that is %s", async (state, text) => {
    renderVault(
      "/vault",
      only({ state, policy: { ...mirror.policy, level: "none" } })
    )
    const row = (await list("Mirrors")).getByRole("listitem")
    expect(row).toHaveTextContent(text)
    expect(row).not.toHaveTextContent(/keeps this mirror/)
  })

  it("says that there is no mirror yet", async () => {
    renderVault("/vault", {
      [vault.mirrors]: () => ({ items: [], next_cursor: null }),
    })
    expect(
      await screen.findByText(/Vault has no mirror of yours yet/)
    ).toBeInTheDocument()
  })
})

describe("the overview", () => {
  it("counts the mirrors by state, and shows the space of all users", async () => {
    renderVault("/vault")
    const states = await list("Mirrors by state")
    expect(
      states.getAllByRole("listitem").map(({ textContent }) => textContent)
    ).toEqual(["Has a problem: 1", "Healthy: 1"])
    expect(screen.getByText("4.9 KiB of 976.6 KiB")).toBeInTheDocument()
    expect(
      screen.getByText("13.0 KiB, without a configured limit")
    ).toBeInTheDocument()
    expect(screen.getByText(/of all users together/i)).toBeInTheDocument()
  })

  it("does not hide the mirrors when it fails", async () => {
    renderVault("/vault", {
      [vault.overview]: failing({ kind: "terminal", status: 504 }),
    })
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /did not answer in time/i
    )
    expect(
      (await list("Mirrors")).getByRole("link", { name: "acme/widget-1" })
    ).toBeInTheDocument()
  })
})

describe("the restore drills", () => {
  it("shows a passed and a failed drill with their reason", async () => {
    renderVault("/vault")
    const [passed, failed] = (await list("Restore drills")).getAllByRole(
      "listitem"
    )
    expect(passed).toHaveTextContent(/The restore worked/)
    expect(passed).toHaveTextContent("3 of 3 branches and tags")
    expect(passed).toHaveTextContent(/from this server/i)
    expect(failed).toHaveTextContent(
      "The restore failed: the branches and tags did not match."
    )
  })
})

describe("the service", () => {
  it("is not offered without its section", async () => {
    renderVault("/vault", {
      "GET /v1/capabilities": () => capabilitiesWith("github"),
    })
    expect(
      await screen.findByText(/not available in this deployment/i)
    ).toBeInTheDocument()
  })

  it.each([502, 503])(
    "says that it does not answer after a %i",
    async (status) => {
      const failure = failing({ kind: "terminal", status })
      renderVault("/vault", {
        [vault.mirrors]: failure,
        [vault.overview]: failure,
        [vault.drills]: failure,
      })
      const alerts = await screen.findAllByRole("alert")
      expect(alerts[0]).toHaveTextContent("Git Vault does not answer now.")
    }
  )
})
