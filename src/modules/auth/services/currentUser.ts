import { auth } from '../../../config/firebase'
import type { User } from '../../../types'
import { userService } from './userService'

/** How long a fetched user is reused. Long enough to cover one page load, short enough to stay current. */
const FRESH_MS = 15_000

let entry: { uid: string; at: number; request: Promise<User> } | null = null

/**
 * The signed-in user (`GET /user`), shared by the route guard, the dashboard and the nav so one page
 * load makes one request. Calls in flight are joined and a result is reused for a few seconds.
 * Pass `force` after something that changes the user (payment, SIM created) to skip the reuse.
 */
export function getSharedCurrentUser(options: { force?: boolean } = {}): Promise<User> {
  const uid = auth.currentUser?.uid ?? ''
  if (!options.force && entry && entry.uid === uid && Date.now() - entry.at < FRESH_MS) {
    return entry.request
  }
  const request = userService.getCurrentUser()
  const current = { uid, at: Date.now(), request }
  entry = current
  // A failed request must not be served to the next caller.
  request.catch(() => {
    if (entry === current) entry = null
  })
  return request
}

export function invalidateSharedCurrentUser(): void {
  entry = null
}
