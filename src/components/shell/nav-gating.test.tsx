import { cleanup, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"
import type { NavEntry } from "@/app/navigation"
import type { RouteModules } from "@/app/router"
import { NAV_ENTRIES } from "@/app/navigation"
import type { Gateway } from "@/api/gateway/client"
import {
  fullDeployment,
  telegramOnlyDeployment,
} from "@/capabilities/capability-fixtures"
import { gatewayOf, renderApp } from "@/test/app-harness"

/**
 * A registry fixture with one entry that requires `content.submit`, riding
 * beside the two real entries. It goes through the same seam production
 * registries will, so the gating is exercised end to end.
 */
const gatedRegistry: readonly NavEntry[] = [
  { id: "search", label: "Search", path: "/" },
  { id: "collections", label: "Collections", path: "/collections" },
  {
    id: "capture",
    label: "Capture",
    path: "/capture",
    requires: "content.submit",
  },
]

/**
 * The gateway doubles below answer every request with the capabilities. The real
 * search page would read that as a result page and take the shell down with it,
 * as soon as its chunk arrives before the test ends.
 */
const inertSearch: RouteModules = {
  search: () => Promise.resolve({ default: () => <p>Search page</p> }),
}

// eslint-disable-next-line max-lines-per-function -- Navigation capability cases share one reset fixture.
describe("capability-gated navigation", () => {
  beforeEach(() => {
    sessionStorage.clear()
    window.history.replaceState(null, "", "/")
    localStorage.clear()
  })

  it("shows a nav entry whose requirement the document lists", async () => {
    renderApp({
      gateway: gatewayOf(() => Promise.resolve(fullDeployment)),
      navEntries: gatedRegistry,
      routeModules: inertSearch,
    })

    await waitFor(() => {
      expect(screen.getByRole("banner")).toBeInTheDocument()
    })
    expect(
      await screen.findByRole("link", { name: /capture/i })
    ).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /^search$/i })).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: /^collections$/i })
    ).toBeInTheDocument()
  })

  it("hides a nav entry whose requirement the document omits and keeps core entries", async () => {
    renderApp({
      gateway: gatewayOf(() => Promise.resolve(telegramOnlyDeployment)),
      navEntries: [
        ...gatedRegistry,
        {
          id: "mini-app",
          label: "Mini app",
          path: "/mini-app",
          requires: "telegram.mini_app",
        },
      ],
      routeModules: inertSearch,
    })

    // Only the document brings this entry. Before it, nothing gated shows.
    await screen.findByRole("link", { name: /mini app/i })
    expect(
      screen.queryByRole("link", { name: /capture/i })
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: /^collections$/i })
    ).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /^search$/i })).toBeInTheDocument()
  })

  it("hides GitHub and Vault when their capabilities are absent", async () => {
    renderApp({
      gateway: gatewayOf(() =>
        Promise.resolve({ capabilities: [], services: [] })
      ),
    })

    await waitFor(() => {
      expect(screen.getByRole("banner")).toBeInTheDocument()
    })
    expect(NAV_ENTRIES.map((entry) => entry.id)).toEqual(
      expect.arrayContaining(["github", "vault"])
    )
    expect(
      screen.queryByRole("link", { name: /^github$/i })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("link", { name: /^git vault$/i })
    ).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Sources" })).toBeNull()
  })

  it("hides social and AI archive providers when their capabilities are absent", async () => {
    renderApp({
      gateway: gatewayOf(() =>
        Promise.resolve({ capabilities: [], services: [] })
      ),
    })

    await waitFor(() => {
      expect(screen.getByRole("banner")).toBeInTheDocument()
    })
    expect(NAV_ENTRIES.map((entry) => entry.id)).toEqual(
      expect.arrayContaining(["x", "chatgpt-archive", "claude-archive"])
    )
    expect(screen.queryByRole("link", { name: /^x$/i })).not.toBeInTheDocument()
    expect(
      screen.queryByRole("link", { name: /^chatgpt archive$/i })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("link", { name: /^claude archive$/i })
    ).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Sources" })).toBeNull()
  })

  it("declares independent owner inspection destinations", () => {
    expect(NAV_ENTRIES).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "ops",
          path: "/ops",
          requires: "platform.operations.inspect",
        }),
        expect.objectContaining({
          id: "ops-schedules",
          path: "/ops/schedules",
          requires: "platform.schedules.inspect",
        }),
        expect.objectContaining({
          id: "ops-audit",
          path: "/ops/audit",
          requires: "platform.audit.inspect",
        }),
      ])
    )
  })

  it("keeps core entries while discovery is pending or has failed", async () => {
    /**
     * Boot resolves on the first call; every later call — discovery among
     * them — meets the fate `settled` chooses.
     */
    function bootThen(settled: () => Promise<unknown>): {
      gateway: Gateway
      calls: () => number
    } {
      let calls = 0
      return {
        gateway: gatewayOf(() => {
          calls += 1
          return calls === 1 ? Promise.resolve(fullDeployment) : settled()
        }),
        calls: () => calls,
      }
    }

    // Discovery never answers: the read hangs after boot.
    const hanging = bootThen(() => new Promise(() => {}))
    renderApp({ gateway: hanging.gateway, navEntries: gatedRegistry })

    await waitFor(() => {
      expect(screen.getByRole("banner")).toBeInTheDocument()
    })
    // Discovery must actually be attempted by the composition, not skipped.
    await waitFor(() => {
      expect(hanging.calls()).toBeGreaterThanOrEqual(2)
    })
    expect(screen.getByRole("link", { name: /^search$/i })).toBeInTheDocument()
    expect(
      screen.queryByRole("link", { name: /capture/i })
    ).not.toBeInTheDocument()

    // Discovery fails: the core entries survive that too.
    cleanup()
    sessionStorage.clear()
    window.history.replaceState(null, "", "/")
    localStorage.clear()
    const failing = bootThen(() => Promise.reject({ kind: "offline" }))
    renderApp({ gateway: failing.gateway, navEntries: gatedRegistry })

    await waitFor(() => {
      expect(screen.getByRole("banner")).toBeInTheDocument()
    })
    expect(screen.getByRole("link", { name: /^search$/i })).toBeInTheDocument()
    expect(
      screen.queryByRole("link", { name: /capture/i })
    ).not.toBeInTheDocument()
  })
})
