import { screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { failing } from "@/test/library-fixtures"
import { mirror, renderVault, snapshots, vault } from "@/test/vault-fixtures"

const PATH = `/vault/${mirror.mirror_id}`
const region = async (name: string) =>
  within(await screen.findByRole("region", { name }))
const rows = async () =>
  Array.from((await screen.findByRole("list", { name: "Snapshots" })).children)

describe("one mirror", () => {
  it("keeps the last backup and the last fetch apart", async () => {
    renderVault(PATH)
    const backup = await region("Backup")
    const time = (name: string) =>
      backup.getByText(name).nextElementSibling?.querySelector("time")?.dateTime
    expect(time("Last backup")).toBe("2026-06-02T08:01:00Z")
    expect(time("Checked")).toBe("2026-06-02T08:03:00Z")
    expect(time("Last fetch from GitHub")).toBe("2026-06-03T08:00:00.5Z")
    expect(time("Last copy in S3")).toBe("2026-06-02T08:10:00Z")
    expect(time("Last restore drill")).toBe("2026-06-02T11:01:00Z")
    expect(
      screen.getByRole("link", { name: "Its page in your catalog" })
    ).toHaveAttribute("href", `/github/${mirror.repository_id}`)
  })

  it("says that nothing is a backup while no snapshot passed its check", async () => {
    renderVault(PATH, {
      [vault.mirror]: () => ({ ...mirror, last_verified_snapshot: null }),
    })
    expect(
      (await region("Backup")).getByText(
        "No backup yet: no snapshot has passed its check."
      )
    ).toBeInTheDocument()
  })

  it("names a failed check and a failed drill", async () => {
    renderVault(PATH, {
      [vault.mirror]: () => ({
        ...mirror,
        last_check: {
          ...mirror.last_check,
          outcome: "failed",
          failure_code: "hash_mismatch",
        },
        last_drill: {
          ...mirror.last_drill,
          outcome: "failed",
          failure_code: "from_the_future",
        },
      }),
    })
    const backup = await region("Backup")
    expect(
      backup.getByText(/Failed: the bytes are not the ones that were written/)
    ).toBeInTheDocument()
    expect(backup.getByText(/Failed: from the future/)).toBeInTheDocument()
  })

  it("shows what the policy asks for", async () => {
    renderVault(PATH)
    const policy = await region("What Vault keeps")
    expect(policy.getByText("The Git history")).toBeInTheDocument()
    expect(policy.getByText("Once a day")).toBeInTheDocument()
    expect(policy.getByText("Wiki")).toBeInTheDocument()
  })

  it("has no link to the catalog without the id of the repository", async () => {
    renderVault(PATH, {
      [vault.mirror]: () => ({ ...mirror, repository_id: null }),
    })
    await region("What Vault keeps")
    expect(
      screen.queryByRole("link", { name: "Its page in your catalog" })
    ).toBeNull()
  })

  it("shows the snapshots with their check, copy, drill and protection", async () => {
    renderVault(PATH)
    const [fresh, kept] = await rows()
    expect(fresh).toHaveTextContent("Not checked yet")
    expect(fresh).toHaveTextContent("Not copied to S3")
    expect(kept).toHaveTextContent(/Check: Passed/)
    expect(kept).toHaveTextContent(/Copied to S3/)
    expect(kept).toHaveTextContent(/Restore drill: Passed/)
    expect(kept).toHaveTextContent(
      /The history of the repository was replaced, so Vault protects this older copy/
    )
    expect(kept).toHaveTextContent(/Only the operator can release it/)
    expect(screen.queryByRole("button", { name: /release|pin/i })).toBeNull()
  })

  it("shows values that it does not know as they are", async () => {
    renderVault(PATH, {
      [vault.mirror]: () => ({
        ...mirror,
        state: "hibernating",
        policy: { ...mirror.policy, level: "amber", cadence: "lunar" },
      }),
      [vault.snapshots]: () => ({
        items: [
          {
            ...snapshots.items[1],
            state: "frozen",
            pins: [{ ...snapshots.items[1].pins[0], source: "court_order" }],
          },
        ],
        next_cursor: null,
      }),
    })
    expect(await screen.findByText("hibernating")).toBeInTheDocument()
    expect(screen.getByText("amber")).toBeInTheDocument()
    expect(screen.getByText("lunar")).toBeInTheDocument()
    const [row] = await rows()
    expect(row).toHaveTextContent(/frozen/)
    expect(row).toHaveTextContent(/court_order/)
  })

  it("says that there is no such mirror", async () => {
    renderVault(PATH, {
      [vault.mirror]: failing({ kind: "not-found", status: 404 }),
    })
    expect(
      await screen.findByRole("heading", { name: "No such mirror" })
    ).toBeInTheDocument()
    expect(screen.queryByRole("list", { name: "Snapshots" })).toBeNull()
  })
})
