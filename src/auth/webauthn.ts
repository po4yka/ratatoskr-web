/**
 * The browser's side of a passkey. Platform makes the options and reads the
 * answer, and both go through here as they are.
 */

/** Whether this browser reads the JSON form of WebAuthn, which Platform uses. */
export function supportsPasskeys(): boolean {
  return (
    typeof PublicKeyCredential === "function" &&
    "parseRequestOptionsFromJSON" in PublicKeyCredential
  )
}

/** Ask the person for a passkey of this site. Rejects as the browser does. */
export async function askForPasskey(
  options: unknown,
  signal: AbortSignal
): Promise<unknown> {
  // The contract leaves the options open, and the browser checks them itself.
  const publicKey = PublicKeyCredential.parseRequestOptionsFromJSON(
    options as PublicKeyCredentialRequestOptionsJSON
  )
  return answerOf(await navigator.credentials.get({ publicKey, signal }))
}

/** Make a new passkey for this site. Rejects as the browser does. */
export async function makePasskey(
  options: unknown,
  signal: AbortSignal
): Promise<unknown> {
  const publicKey = PublicKeyCredential.parseCreationOptionsFromJSON(
    options as PublicKeyCredentialCreationOptionsJSON
  )
  return answerOf(await navigator.credentials.create({ publicKey, signal }))
}

function answerOf(credential: Credential | null): unknown {
  if (credential === null)
    throw new DOMException("No passkey.", "NotAllowedError")
  return (credential as PublicKeyCredential).toJSON()
}

/** Why the browser gave no passkey. */
export type AuthenticatorFailure =
  /** The person said no, or let it time out. The browser does not say which. */
  | "cancelled"
  /** This authenticator has a passkey of this user already. */
  | "exists"
  /** The page runs at an address that the passkeys are not made for. */
  | "wrong-origin"
  /** The authenticator cannot do what Platform asks for. */
  | "unsuitable"
  | "failed"

const FAILURES: Readonly<Record<string, AuthenticatorFailure>> = {
  NotAllowedError: "cancelled",
  AbortError: "cancelled",
  InvalidStateError: "exists",
  SecurityError: "wrong-origin",
  ConstraintError: "unsuitable",
  NotSupportedError: "unsuitable",
}

export function authenticatorFailure(cause: unknown): AuthenticatorFailure {
  const name = cause instanceof DOMException ? cause.name : ""
  return FAILURES[name] ?? "failed"
}
