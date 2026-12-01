import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSubscriberForOrder, SubscriberCreationError } from './createSubscriberForOrder'
import { clearSignupOrder, getSignupOrder, saveSignupOrder, type SignupOrder } from './signupOrderStore'
import { subscriptionService } from '../../subscription/services/subscriptionService'
import { paymentService } from '../../payment/services/paymentService'

vi.mock('../../subscription/services/subscriptionService', () => ({
  subscriptionService: { createSubscription: vi.fn() },
}))
vi.mock('../../payment/services/paymentService', () => ({
  paymentService: { requestRefund: vi.fn() },
}))

const create = vi.mocked(subscriptionService.createSubscription)
const refund = vi.mocked(paymentService.requestRefund)

const physicalOrder: SignupOrder = {
  orderId: 'order-1',
  planId: 'limes130',
  simType: 'physical',
  planPriceCents: 9900,
  simPriceCents: 2900,
  deliveryFeeCents: 6500,
  discountPercent: 0,
  totalCents: 19300,
  priceChanged: false,
}

describe('createSubscriberForOrder', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearSignupOrder()
    create.mockReset()
    refund.mockReset().mockResolvedValue({ success: true, message: 'ok' })
  })

  it('creates a delivered SIM on the SIM-on-order package and stores the new number', async () => {
    saveSignupOrder(physicalOrder)
    create.mockResolvedValue({ detail: { msisdn: '27612345678' } })

    expect(await createSubscriberForOrder(physicalOrder, 'REF-1')).toBe('27612345678')

    expect(create).toHaveBeenCalledWith({ productId: '7023225P', eSim: false, address: [] })
    expect(getSignupOrder()?.subscriberMsisdn).toBe('27612345678')
    expect(refund).not.toHaveBeenCalled()
  })

  it('creates a SIM in hand on the SIM-in-hand package with its ICCID', async () => {
    const order: SignupOrder = { ...physicalOrder, simType: 'has-sim', iccid: '8927078220008762165' }
    create.mockResolvedValue({ detail: { msisdn: '27612345678' } })

    await createSubscriberForOrder(order, 'REF-1')

    expect(create).toHaveBeenCalledWith({
      productId: '7027225P',
      iccid: '8927078220008762165',
      eSim: false,
      address: [],
    })
  })

  it('falls back to the display number when the plain number is missing', async () => {
    create.mockResolvedValue({ detail: { msisdnDisplay: '061 234 5678' } })
    expect(await createSubscriberForOrder(physicalOrder, 'REF-1')).toBe('061 234 5678')
  })

  it('never creates a second line for an order that already has one', async () => {
    const order = { ...physicalOrder, subscriberMsisdn: '27612345678' }
    expect(await createSubscriberForOrder(order, 'REF-1')).toBe('27612345678')
    expect(create).not.toHaveBeenCalled()
  })

  it('refunds the payment when the line cannot be created', async () => {
    saveSignupOrder(physicalOrder)
    create.mockRejectedValue(new Error('MVNX down'))

    const failure = await createSubscriberForOrder(physicalOrder, 'REF-1').catch((err: unknown) => err)

    expect(failure).toBeInstanceOf(SubscriberCreationError)
    expect(failure).toMatchObject({ refundRequested: true })
    expect((failure as Error).message).toMatch(/refund has been requested/)
    expect(refund).toHaveBeenCalledWith({
      transactionReference: 'REF-1',
      amountInCents: null,
      reason: 'MVNX subscriber creation failed',
    })
    expect(getSignupOrder()?.subscriberMsisdn).toBeUndefined()
  })

  it('treats a response without a number as a failure', async () => {
    create.mockResolvedValue({ detail: {} })
    await expect(createSubscriberForOrder(physicalOrder, 'REF-1')).rejects.toBeInstanceOf(SubscriberCreationError)
    expect(refund).toHaveBeenCalledTimes(1)
  })

  it('tells the customer to contact support when the refund request also fails', async () => {
    create.mockRejectedValue(new Error('MVNX down'))
    refund.mockRejectedValue(new Error('refund down'))

    const failure = await createSubscriberForOrder(physicalOrder, 'REF-1').catch((err: unknown) => err)

    expect(failure).toMatchObject({ refundRequested: false })
    expect((failure as Error).message).toMatch(/contact support/)
  })
})
