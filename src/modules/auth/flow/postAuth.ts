import { userService } from '../services/userService'
import { userHasProvisionedSim } from '../utils/userProvisioning'
import { getPostAuthRedirectPath } from '../utils/getPostAuthRedirect'
import { configurePathForPlan } from '../../catalog/services/publicPlans'
import { CUSTOM_PLAN_ID } from './customPlanStore'
import { fetchSignupSessionState } from './signupApi'
import { claimSignupOrder, SignupClaimError } from './signupClaim'
import { getPackageSelection } from './packageSelectionStore'
import { getSignupOrder } from './signupOrderStore'
import { isSignupSessionLost, SIGNUP_SESSION_LOST_MESSAGE } from './signupSession'

export const DETAILS_PATH = '/your-details'
export const DOCUMENTS_PATH = '/upload-documents'
export const CHECKOUT_ROUTE_PATH = '/checkout'
export const PAY_PATH = '/pay'

/** Route state a page reads to show why it was sent back, as `location.state.flowError`. */
export interface PostAuthRoute {
  path: string
  state?: { flowError: string }
}

/** Where a failed claim sends the customer, and what they are told. */
export function routeForClaimError(err: unknown, planId: string): PostAuthRoute {
  if (isSignupSessionLost(err)) return { path: DETAILS_PATH, state: { flowError: SIGNUP_SESSION_LOST_MESSAGE } }
  if (err instanceof SignupClaimError) {
    switch (err.code) {
      case 'SIGNUP_INCOMPLETE':
        // Checkout saves the draft, so the customer can place the order from there.
        return { path: CHECKOUT_ROUTE_PATH }
      case 'PLAN_UNAVAILABLE':
        return { path: '/subscriptions', state: { flowError: 'That plan is no longer available. Please choose another.' } }
      case 'ICCID_NOT_AVAILABLE':
        return {
          path: configurePathForPlan(planId),
          state: { flowError: 'That SIM is no longer available. Please check it again.' },
        }
      case 'DOCUMENTS_UNAVAILABLE':
        return { path: DOCUMENTS_PATH, state: { flowError: err.message } }
      default:
        return { path: CHECKOUT_ROUTE_PATH, state: { flowError: err.message } }
    }
  }
  return { path: CHECKOUT_ROUTE_PATH, state: { flowError: 'We could not create your order. Please try again.' } }
}

/**
 * Continues a pre-login purchase after the customer has signed in or registered in this tab.
 * Returns `null` when there is nothing to continue (no selection, or the account already has a SIM).
 * Otherwise sends the customer to the first unfinished step, or claims the order and goes to payment.
 */
export async function continuePurchaseAfterAuth(): Promise<PostAuthRoute | null> {
  const selection = getPackageSelection()
  if (!selection) return null

  try {
    if (userHasProvisionedSim(await userService.getCurrentUser())) return null
  } catch {
    return null
  }

  if (selection.planId === CUSTOM_PLAN_ID) return { path: CHECKOUT_ROUTE_PATH }
  if (getSignupOrder()) return { path: PAY_PATH }

  let state
  try {
    state = await fetchSignupSessionState()
  } catch (err) {
    return routeForClaimError(err, selection.planId)
  }
  if (!state?.detailsSaved) return { path: DETAILS_PATH }
  if (!state.documents.id || !state.documents.poa) return { path: DOCUMENTS_PATH }

  try {
    await claimSignupOrder()
    return { path: PAY_PATH }
  } catch (err) {
    return routeForClaimError(err, selection.planId)
  }
}

/** Where a customer goes after signing in or registering: the purchase if there is one, else the usual place. */
export async function postAuthDestination(): Promise<PostAuthRoute> {
  return (await continuePurchaseAfterAuth()) ?? { path: await getPostAuthRedirectPath() }
}
