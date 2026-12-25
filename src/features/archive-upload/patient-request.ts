import type { HttpApiError } from "@/api/gateway/errors"

/** The limit is one of a minute, and the answer does not always name a time. */
const DEFAULT_SECONDS = 60
/** All waits for one request together. Then the user has to decide. */
const LONGEST_SECONDS = 300

export interface Patience {
  readonly signal: AbortSignal
  /** The seconds of a wait that begins, and null at its end. */
  readonly onWait: (seconds: number | null) => void
}

/** The wait that a refusal asks for, or null when it is about something else. */
function secondsOf(failure: unknown): number | null {
  const { status, retryAfterSeconds = DEFAULT_SECONDS } = (failure ??
    {}) as Partial<HttpApiError>
  return status === 429 ? Math.max(1, retryAfterSeconds) : null
}

function pause(seconds: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", stop)
      resolve()
    }, seconds * 1000)
    signal.addEventListener("abort", stop, { once: true })
  })
}

/**
 * Sends a request, and again after a `429`. That answer says that nothing was
 * stored, so the repeat is safe for every request.
 */
export async function askPatiently<T>(
  send: () => Promise<T>,
  { signal, onWait }: Patience
): Promise<T> {
  let waited = 0
  for (;;) {
    try {
      return await send()
    } catch (failure) {
      const seconds = secondsOf(failure)
      if (seconds === null || waited + seconds > LONGEST_SECONDS) throw failure
      signal.throwIfAborted()
      waited += seconds
      onWait(seconds)
      try {
        await pause(seconds, signal)
      } finally {
        onWait(null)
      }
    }
  }
}
