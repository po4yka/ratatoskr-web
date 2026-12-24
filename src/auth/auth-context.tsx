/* eslint-disable react-refresh/only-export-components */
// Precedent: theme-provider.tsx. The context provider and its hook are one
// unit; splitting them across files would scatter the session lifecycle.
import * as React from "react"
import type { AuthProvider as Provider } from "./provider"
import type {
  PasskeySignInOutcome,
  SignInOutcome,
  SignOutOutcome,
} from "./provider"
import type { SessionWiring } from "./session-gateway"
import { createUnsavedText } from "./unsaved"
import { UnsavedContext } from "./use-unsaved"

/**
 * Where the application stands while and after boot resolves. The four
 * states map one to one onto designed surfaces: a pending state, the
 * protected shell, the unauthorized surface, and a boot failure with retry.
 */
export type AuthState =
  | { status: "booting" }
  | { status: "authenticated" }
  /** `notice` tells a user who had a session why the sign-in page is here. */
  | { status: "unauthenticated"; notice?: "signed-out" | "ended" }
  | { status: "unreachable" }

export interface AuthContextValue {
  state: AuthState
  signIn(code: string): Promise<SignInOutcome>
  signInWithPasskey(signal: AbortSignal): Promise<PasskeySignInOutcome>
  /** Only `signed-out` ends the session here: the server decides. */
  signOut(): Promise<SignOutOutcome>
  retryBoot(): void
}

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined)

export interface AuthProviderProps {
  wiring: SessionWiring
  children: React.ReactNode
}

/** How often an open tab looks whether the cookie needs a refresh. */
const REFRESH_CHECK_INTERVAL = 60 * 60 * 1000

/**
 * Keep the session of an open tab fresh: at once, every hour, and when the
 * user comes back, because a browser stops the timers of a sleeping tab.
 */
function keepSessionFresh(provider: Provider): () => void {
  const keep = () => void provider.keepFresh()
  keep()
  const timer = window.setInterval(keep, REFRESH_CHECK_INTERVAL)
  document.addEventListener("visibilitychange", keep)
  return () => {
    window.clearInterval(timer)
    document.removeEventListener("visibilitychange", keep)
  }
}

/**
 * Own the session lifecycle for the React tree: ask once at the start whether
 * a session stands, expose sign-in and sign-out as awaited actions that move
 * the state, follow what other tabs do, and let a failed boot be retried.
 */
export function AuthProvider({ wiring, children }: AuthProviderProps) {
  const [state, setState] = React.useState<AuthState>({ status: "booting" })
  const [unsaved] = React.useState(createUnsavedText)
  // Retrying boot means running the same effect again; the attempt counter
  // is what re-triggers it, and retry itself moves the surface to pending.
  const [attempt, setAttempt] = React.useState(0)

  const boot = React.useCallback(() => {
    setState({ status: "booting" })
    setAttempt((current) => current + 1)
  }, [])

  React.useEffect(
    () =>
      wiring.watch((change, userId) => {
        if (change === "signed-out") unsaved.clear()
        else unsaved.keep(userId)
        // Another session can belong to another user, so nothing that this
        // tab shows may stay.
        if (change === "replaced") return boot()
        setState((current) =>
          current.status === "authenticated"
            ? { status: "unauthenticated", notice: "ended" }
            : current
        )
      }),
    [wiring, boot, unsaved]
  )

  React.useEffect(() => {
    let alive = true
    wiring.provider.probe().then(
      (status) => {
        if (!alive) return
        if (status === "authenticated") unsaved.claim(wiring.userId())
        setState({ status })
      },
      () => {
        // The provider maps its failures already; this backstop keeps an
        // unexpected throw from stranding the app in the pending state.
        if (alive) setState({ status: "unreachable" })
      }
    )
    return () => {
      alive = false
    }
  }, [wiring, attempt, unsaved])

  const signedIn = state.status === "authenticated"
  React.useEffect(
    () => (signedIn ? keepSessionFresh(wiring.provider) : undefined),
    [signedIn, wiring]
  )

  const value = React.useMemo<AuthContextValue>(() => {
    async function enter<T extends { status: string }>(attempt: Promise<T>) {
      const outcome = await attempt
      if (outcome.status === "signed-in") {
        unsaved.claim(wiring.userId())
        setState({ status: "authenticated" })
      }
      return outcome
    }
    return {
      state,
      signIn: (code) => enter(wiring.provider.signIn(code)),
      signInWithPasskey: (signal) =>
        enter(wiring.provider.signInWithPasskey(signal)),
      async signOut() {
        const outcome = await wiring.provider.signOut()
        if (outcome.status === "signed-out") {
          unsaved.clear()
          setState({ status: "unauthenticated", notice: "signed-out" })
        }
        return outcome
      },
      retryBoot: boot,
    }
  }, [state, wiring, boot, unsaved])

  return (
    <AuthContext.Provider value={value}>
      <UnsavedContext.Provider value={unsaved}>
        {children}
      </UnsavedContext.Provider>
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const context = React.useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
