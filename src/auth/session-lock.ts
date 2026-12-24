const LOCK_NAME = "ratatoskr.session"

/** Run a call that sets the session cookie while no other such call runs. */
export type Exclusive = <T>(run: () => Promise<T>) => Promise<T>

let queue: Promise<unknown> = Promise.resolve()

/** The order of one page, for a context without the Web Locks API. */
const onePage: Exclusive = (run) => {
  const result = queue.then(run)
  queue = result.catch(() => undefined)
  return result
}

/**
 * One sign-in, refresh or sign-out at a time over all tabs. Each of them sets
 * the one cookie that the tabs share, and the answer that arrives last wins:
 * without the lock, a refresh that runs beside a sign-out could bring the
 * session back. The browser frees the lock of a tab that goes away.
 */
export const exclusive: Exclusive = async (run) => {
  // Only a page of a secure origin has the API. No other page can hold the
  // cookie either, so the order of one page is enough there.
  const locks = (navigator as Partial<Navigator>).locks
  return locks === undefined
    ? onePage(run)
    : await locks.request(LOCK_NAME, run)
}
