import { useEffect } from "react"

const WAIT_MS = 5000

/** Calls `again` after a wait, as long as something is still to come. */
export function useAgain(isWaiting: boolean, again: () => void) {
  useEffect(() => {
    if (!isWaiting) return undefined
    const timer = window.setTimeout(again, WAIT_MS)
    return () => window.clearTimeout(timer)
  }, [isWaiting, again])
}
