const prefix = "ratatoskr.operation.stop.v1."

/** The server does not tell of an earlier request to stop, so this tab does. */
export function rememberStop(operationId: string): void {
  try {
    sessionStorage.setItem(`${prefix}${operationId}`, "asked")
  } catch {
    // The request stands without the memory, and a second one changes nothing.
  }
}

export function hasAskedToStop(operationId: string): boolean {
  try {
    return sessionStorage.getItem(`${prefix}${operationId}`) !== null
  } catch {
    return false
  }
}
