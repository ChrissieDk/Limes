import type { User } from '../../../types'
import type { RicaData, SelectedPackage } from '../components/ShippingModal'
import type { SignupAddress } from './signupApi'
import { userHasProvisionedSim } from '../utils/userProvisioning'
import { buildCartTotals } from './cartPricing'
import type { FlowPlan } from './planLookup'
import { simProductIdFor } from './packageSelectionStore'

/**
 * A signed-in customer who has completed RICA and already has a line pays for another SIM from the
 * dashboard, skipping the account and RICA steps. Everyone else follows the guest steps.
 */
export function isEligibleForDirectPurchase(user: User): boolean {
  return user.ricaComplete === true && userHasProvisionedSim(user)
}

/**
 * The dashboard payment modal's package for a catalogue plan. The price is the full plan price plus
 * the SIM fee: an existing customer adding a SIM gets no first-purchase discount, matching the server's
 * direct order. Delivery travels separately in `deliveryCents` so the modal shows and charges the
 * catalogue fee. A built plan has no product of its own, so it carries the SIM's (only recorded in analytics):
 * the server prices it from the amounts kept with it.
 */
export function selectedPackageFromPlan(
  flow: FlowPlan,
  simOption: 'physical' | 'has-sim',
  iccid?: string,
): SelectedPackage {
  const { plan, fees } = flow

  const totals = buildCartTotals({ ...plan, firstPurchaseDiscountPercent: undefined }, simOption, fees)
  const priceInCents = totals.dueTodayCents - totals.deliveryCents
  return {
    productId: plan.productId ?? simProductIdFor(simOption),
    simPackageProductId: simProductIdFor(simOption),
    name: plan.name,
    price: priceInCents / 100,
    priceInCents,
    deliveryCents: totals.deliveryCents,
    packageType: 'contract',
    simStatus: simOption === 'has-sim' ? 'has-sim' : 'needs-sim',
    planChargeType: 'once-off',
    ...(simOption === 'has-sim' && iccid ? { iccid } : {}),
    isSignupPlan: true,
    signupPlanId: plan.id,
    ...(plan.items ? { signupPlanItems: plan.items } : {}),
    features: { description: plan.features.map((feature) => feature.label).join(', ') },
  }
}

/** The delivery address for a direct order, from the account address. `null` while any part is missing. */
export function signupAddressFromRica(address: RicaData['address'] | undefined): SignupAddress | null {
  if (!address) return null
  const { streetNo, streetName, suburb, city, stateOrProvince, postCode, country } = address
  if (!streetNo || !streetName || !suburb || !city || !stateOrProvince || !postCode || !country) return null
  return { streetNo, streetName, suburb, city, stateOrProvince, postCode, country }
}
