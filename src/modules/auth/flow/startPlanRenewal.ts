import { paymentService } from '../../payment/services/paymentService'
import { getDefaultExpiryDate } from '../../payment/utils/dynamicPricing'
import type { PublicPlanItem } from '../../catalog/services/publicPlans'

/**
 * Starts the monthly renewal of a signup plan (`POST /api/payment/dynamic-services/recurring`), as the
 * dashboard flow does for its monthly plans. Nothing is charged now: the signup payment covers the first
 * month, and Paystack then charges the sum of the items' prices on the same date every month.
 *
 * Needs a card saved by the signup payment. Returns whether the renewal started: a payment that saved no
 * card (SnapScan, EFT) or a plan without contents cannot renew, and that must not undo a paid line.
 */
export async function startPlanRenewal(msisdn: string, items: PublicPlanItem[] | undefined): Promise<boolean> {
  if (!items?.length) return false
  try {
    const cards = await paymentService.getSavedCards()
    if (!cards?.length) return false

    const expiryDate = getDefaultExpiryDate()
    const response = await paymentService.createDynamicServicesRecurring({
      msisdn,
      paymentMethodId: cards[0].id,
      services: items.map((item) => ({
        definitionCode: item.definitionCode,
        value: item.value,
        priceInCents: item.priceCents,
        expiryDate,
      })),
    })
    return response.success
  } catch {
    return false
  }
}
