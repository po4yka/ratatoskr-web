/** The server does not always send `Retry-After`. Its limits are per minute. */
const DEFAULT_WAIT_SECONDS = 60

/** How long to wait after a `429`, in words. */
export function waitText(seconds = DEFAULT_WAIT_SECONDS): string {
  if (seconds < 60) return `${seconds} seconds`
  const minutes = Math.ceil(seconds / 60)
  return minutes === 1 ? "a minute" : `${minutes} minutes`
}
