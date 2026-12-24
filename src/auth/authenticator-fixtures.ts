import { vi } from "vitest"

/** A credential as the browser gives it: `toJSON()` is all the client reads. */
export const credentialOf = (json: unknown) => ({ toJSON: () => json })

type Ask = (options: {
  publicKey: unknown
  signal?: AbortSignal
}) => Promise<unknown>

/**
 * jsdom has no WebAuthn. This stands in for the browser: the parsers mark what
 * went through them, and the test answers for the authenticator.
 */
export function stubAuthenticator(answers: { get?: Ask; create?: Ask }) {
  vi.stubGlobal(
    "PublicKeyCredential",
    Object.assign(function PublicKeyCredential() {}, {
      parseRequestOptionsFromJSON: (json: unknown) => ({ request: json }),
      parseCreationOptionsFromJSON: (json: unknown) => ({ creation: json }),
    })
  )
  const refuse: Ask = () => Promise.reject(new Error("not expected"))
  const get = vi.fn(answers.get ?? refuse)
  const create = vi.fn(answers.create ?? refuse)
  Object.defineProperty(navigator, "credentials", {
    configurable: true,
    value: { get, create },
  })
  return { get, create }
}

export function removeAuthenticator() {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, "credentials")
}

export const domError = (name: string) => new DOMException("refused", name)
