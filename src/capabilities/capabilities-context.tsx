/* eslint-disable react-refresh/only-export-components */
// Precedent: auth-context.tsx. The context provider and its hook are one
// unit; splitting them across files would scatter the discovery lifecycle.
import * as React from "react"
import type { Gateway } from "@/api/gateway/client"
import type { CapabilityDocument, CapabilitiesStatus } from "./gating"

/**
 * The one read capability gating may ever be based on. Authenticated like
 * every /v1 route, cheap and stable by the contract's own description.
 */
const CAPABILITIES_PATH = "/v1/capabilities"

export interface CapabilitiesContextValue {
  status: CapabilitiesStatus
  /** The held document, or null whenever no answer currently stands. */
  document: CapabilityDocument | null
  /** Re-read after a failed discovery. */
  retry(): void
}

const CapabilitiesContext = React.createContext<
  CapabilitiesContextValue | undefined
>(undefined)

export interface CapabilitiesProviderProps {
  gateway: Gateway
  children: React.ReactNode
}

/**
 * Own capability discovery for the protected tree: read the document on
 * mount, refresh it when connectivity returns, and keep a failed read its
 * own state — a broken deployment never becomes an answer about what the
 * deployment can do. Mounted only around authenticated sessions; signed out,
 * nothing here exists and no request is sent.
 */
export function CapabilitiesProvider({
  gateway,
  children,
}: CapabilitiesProviderProps) {
  const [state, setState] = React.useState<{
    status: CapabilitiesStatus
    document: CapabilityDocument | null
  }>({ status: "loading", document: null })
  // Retrying, like reconnecting, means running the same read again: drop
  // whatever answer stood, move to pending, and let the attempt counter
  // re-trigger the effect. The reset lives here rather than in the effect so
  // the effect only ever settles an answer.
  const [attempt, setAttempt] = React.useState(0)
  // Where the read stands, and whether the network came back since it began.
  // The answer sets this itself: an effect would run after the render, and an
  // `online` event in between would find the old value.
  const read = React.useRef<{
    status: CapabilitiesStatus
    cameBack: boolean
  }>({ status: "loading", cameBack: false })

  const restart = React.useCallback(() => {
    read.current = { status: "loading", cameBack: false }
    setState({ status: "loading", document: null })
    setAttempt((current) => current + 1)
  }, [])

  React.useEffect(() => {
    let alive = true
    read.current = { status: "loading", cameBack: false }
    const fail = () => {
      // The network came back while this read was being lost, so one more read
      // is due. The next one starts without the mark, so this is no loop.
      if (read.current.cameBack) return restart()
      read.current.status = "failed"
      setState({ status: "failed", document: null })
    }
    gateway.request<CapabilityDocument>({ path: CAPABILITIES_PATH }).then(
      (document) => {
        if (alive && document !== undefined) {
          read.current.status = "ready"
          setState({ status: "ready", document })
        } else if (alive) {
          // A 2xx with no body is not an empty deployment; it is an answer
          // this client cannot use, so it decides nothing.
          fail()
        }
      },
      () => {
        if (alive) fail()
      }
    )
    return () => {
      alive = false
    }
  }, [gateway, attempt, restart])

  React.useEffect(() => {
    // Connectivity returning after a lost answer chases that answer again.
    // While a read runs, nobody knows yet whether its answer is lost, so the
    // return is kept until the read ends.
    // A routine online event — wake-from-sleep, a network handoff — has
    // lost nothing: the held document stays authoritative instead of
    // flapping every gated surface through a pointless pending round.
    const refreshOnReconnect = () => {
      if (read.current.status === "failed") restart()
      else read.current.cameBack = true
    }
    window.addEventListener("online", refreshOnReconnect)
    return () => window.removeEventListener("online", refreshOnReconnect)
  }, [restart])

  const value = React.useMemo<CapabilitiesContextValue>(
    () => ({
      status: state.status,
      document: state.document,
      retry: restart,
    }),
    [state, restart]
  )

  return (
    <CapabilitiesContext.Provider value={value}>
      {children}
    </CapabilitiesContext.Provider>
  )
}

export function useCapabilities(): CapabilitiesContextValue {
  const context = React.useContext(CapabilitiesContext)
  if (context === undefined) {
    throw new Error(
      "useCapabilities must be used within a CapabilitiesProvider"
    )
  }
  return context
}
