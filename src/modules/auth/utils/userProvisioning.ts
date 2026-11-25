import type { User } from '../../../types'

/** True when the user has at least one MSISDN from GET /user (provisioned SIM on account). */
export function userHasProvisionedSim(user: User): boolean {
  return (user.msisdns?.length ?? 0) > 0
}

/** Where customers wait after checkout, until the dashboard unlocks (see `userHasProvisionedSim`). */
export const ORDER_RECEIVED_PATH = '/order-received'
