import { Navigate, useLocation } from "react-router"
import { useAuth } from "@/auth/auth-context"
import { PasskeySignIn } from "./passkey-sign-in"
import { SignInForm } from "./sign-in-form"

const NOTICES = {
  "signed-out": "You are signed out.",
  ended: "Your session ended. Sign in again to go on.",
} as const

function intendedFrom(location: ReturnType<typeof useLocation>): string {
  const state: unknown = location.state
  if (
    typeof state === "object" &&
    state !== null &&
    "from" in state &&
    typeof state.from === "string" &&
    state.from.startsWith("/")
  ) {
    return state.from
  }
  return "/"
}

/**
 * What a visitor without a session sees, wherever they landed. After the
 * sign-in the user returns to the URL they originally asked for.
 */
export default function LoginPage() {
  const { state } = useAuth()
  const intended = intendedFrom(useLocation())

  if (state.status === "authenticated") {
    return <Navigate to={intended} replace />
  }

  const notice = state.status === "unauthenticated" ? state.notice : undefined

  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-6 p-6">
      <h1 className="text-heading-sm font-semibold">Sign in to Ratatoskr</h1>
      {notice !== undefined && (
        <p role="status" className="text-body">
          {NOTICES[notice]}
        </p>
      )}
      <SignInForm />
      <PasskeySignIn />
    </main>
  )
}
