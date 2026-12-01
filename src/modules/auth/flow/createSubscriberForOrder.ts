import { subscriptionService } from '../../subscription/services/subscriptionService'
import { paymentService } from '../../payment/services/paymentService'
import { simProductIdFor } from './packageSelectionStore'
import { saveSignupOrder, type SignupOrder } from './signupOrderStore'

/** Subscriber creation failed after payment. `refundRequested` says whether the refund call went through. */
export class SubscriberCreationError extends Error {
  readonly refundRequested: boolean

  constructor(refundRequested: boolean) {
    super(
      refundRequested
        ? 'We could not set up your line. A refund has been requested and will be processed within 5-7 business days.'
        : 'We could not set up your line. Your payment is safe; please contact support so we can finish setting it up.',
    )
    this.name = 'SubscriberCreationError'
    this.refundRequested = refundRequested
  }
}

/** The new number from the MVNX subscriber body (`detail.msisdn`, or `detail.msisdnDisplay`). */
function msisdnFrom(response: unknown): string {
  const detail = (response as { detail?: unknown } | null)?.detail
  if (!detail || typeof detail !== 'object') return ''
  const { msisdn, msisdnDisplay } = detail as { msisdn?: unknown; msisdnDisplay?: unknown }
  if (typeof msisdn === 'string' && msisdn) return msisdn
  return typeof msisdnDisplay === 'string' ? msisdnDisplay : ''
}

/**
 * Creates the line for a paid signup order (`POST /api/subscriber/create`), the step the dashboard
 * flow runs after payment too. The backend does not check payment and makes a new number on every
 * call without an ICCID, so the number is stored on the order and a stored number is returned as is.
 * On failure the payment is refunded, as `useShippingPayment` does.
 */
export async function createSubscriberForOrder(order: SignupOrder, paymentReference: string): Promise<string> {
  if (order.subscriberMsisdn) return order.subscriberMsisdn

  let msisdn = ''
  try {
    const response = await subscriptionService.createSubscription({
      productId: simProductIdFor(order.simType),
      ...(order.simType === 'has-sim' && order.iccid ? { iccid: order.iccid } : {}),
      eSim: false,
      // The backend takes the address from the account the claim created; anything sent is ignored.
      address: [],
    })
    msisdn = msisdnFrom(response)
  } catch {
    msisdn = ''
  }

  if (!msisdn) {
    let refundRequested = false
    try {
      await paymentService.requestRefund({
        transactionReference: paymentReference,
        amountInCents: null,
        reason: 'MVNX subscriber creation failed',
      })
      refundRequested = true
    } catch {
      // The message tells the customer to contact support instead.
    }
    throw new SubscriberCreationError(refundRequested)
  }

  saveSignupOrder({ ...order, subscriberMsisdn: msisdn })
  return msisdn
}
