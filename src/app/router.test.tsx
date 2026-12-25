import { fireEvent, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"
import type { RouteModules } from "@/app/router"
import { gatewayOf, renderApp } from "@/test/app-harness"
import { ANALYSIS, item, pageOf } from "@/test/library-fixtures"

describe("document reader route", () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    window.history.replaceState(null, "", "/")
  })

  it("opens a result at its document reader route", async () => {
    const routeModules = {
      reader: () =>
        Promise.resolve({ default: () => <h1>Reader fixture arrived</h1> }),
    } as RouteModules
    renderApp({
      gateway: gatewayOf(({ path }) =>
        Promise.resolve(
          path === "/v1/library/search"
            ? pageOf([item])
            : { capabilities: ["library.search"], services: [] }
        )
      ),
      routeModules,
    })

    fireEvent.click(await screen.findByRole("link", { name: item.title }))

    expect(
      await screen.findByRole("heading", { name: /reader fixture arrived/i })
    ).toBeInTheDocument()
    expect(window.location.pathname).toBe(`/documents/${ANALYSIS}`)
  })

  it("opens the protected tags fixture route", async () => {
    window.history.replaceState(null, "", "/tags")
    const routeModules = {
      tags: () =>
        Promise.resolve({ default: () => <h1>Tags fixture arrived</h1> }),
    } as RouteModules
    renderApp({
      gateway: gatewayOf(() =>
        Promise.resolve({ capabilities: ["library.search"], services: [] })
      ),
      routeModules,
    })

    expect(
      await screen.findByRole("heading", { name: /tags fixture arrived/i })
    ).toBeInTheDocument()
  })
})
