import { userService } from '../services/userService'
import { userHasProvisionedSim } from './userProvisioning'

/**
 * Checks whether the current user has a provisioned SIM and returns
 * the appropriate post-auth redirect path.
 *
 * Has SIM  → /dashboard
 * No SIM   → /subscriptions
 * Error    → /subscriptions (safe fallback)
 */
export async function getPostAuthRedirectPath(): Promise<string> {
  try {
    const user = await userService.getCurrentUser()
    return userHasProvisionedSim(user) ? '/dashboard' : '/subscriptions'
  } catch {
    return '/subscriptions'
  }
}
