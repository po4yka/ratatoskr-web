import type { ReactElement } from "react"
import { render } from "@testing-library/react"
import { ThemeProvider } from "@/components/theme-provider"
import type { RouteModules } from "@/app/router"
import type { NavEntry } from "@/app/navigation"
import { createBrowserSession, type AuthProvider } from "@/auth/provider"
import { markAt, NOW } from "@/auth/provider-fixtures"
import type { SessionWiring } from "@/auth/session-gateway"
import { createSessionRecord } from "@/auth/session-record"
import type { Gateway, GatewayRequest } from "@/api/gateway/client"
import App from "@/App"

/** A Gateway double whose request function returns whatever the test needs. */
export function gatewayOf(
  run: (request: GatewayRequest) => Promise<unknown>
): Gateway {
  return {
    request: run as unknown as Gateway["request"],
  }
}

/**
 * The gateway of a visitor: the read at the start finds no session, and after a
 * sign-in the capabilities answer.
 */
export function visitorGateway(): Gateway {
  let hasStarted = false
  return gatewayOf(async () => {
    if (hasStarted) return { capabilities: ["library.search"], services: [] }
    hasStarted = true
    throw { kind: "unauthenticated", status: 401 }
  })
}

export interface HarnessOptions {
  gateway: Gateway
  /** The session operations that a test answers itself. */
  provider?: Partial<AuthProvider>
  /** The clock of the session. It stands still at `NOW` by default. */
  now?: () => number
  routeModules?: RouteModules
  /** Override the primary-navigation registry (gating fixtures ride in here). */
  navEntries?: readonly NavEntry[]
}

/**
 * Render the application the way main.tsx composes it — global providers
 * around the app root — with the session seam injected. Every test that
 * mounts <App /> goes through here so the composition under test stays one.
 *
 * A session stands when the gateway double answers `/v1/capabilities`, and none
 * does when it refuses that read with a 401. The record says that the cookie is
 * fresh, so no test sees a refresh that it did not ask for.
 */
export function renderApp(options: HarnessOptions): {
  wiring: SessionWiring
} & ReturnType<typeof render> {
  const now = options.now ?? (() => NOW)
  const record = createSessionRecord()
  record.write(markAt(now()))
  const provider = {
    ...createBrowserSession({ gateway: options.gateway, record, now }),
    ...options.provider,
  }
  const wiring: SessionWiring = {
    gateway: options.gateway,
    provider,
    userId: record.userId,
    watch: record.watch,
  }

  let tree: ReactElement = (
    <App
      wiring={wiring}
      routeModules={options.routeModules}
      navEntries={options.navEntries}
      publicGateway={options.gateway}
    />
  )
  tree = <ThemeProvider>{tree}</ThemeProvider>

  return { wiring, ...render(tree) }
}
