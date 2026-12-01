import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useShippingPayment } from './useShippingPayment'
import { paymentService } from '../services/paymentService'
import { subscriptionService } from '../../subscription/services/subscriptionService'
import { placeDirectSignupOrder, startSignupOrderPayment } from '../../auth/flow/signupOrders'
import { clearSignupOrder, getSignupOrder, type SignupOrder } from '../../auth/flow/signupOrderStore'
import type { RicaData, SelectedPackage } from '../../auth/components/ShippingModal'

vi.mock('../services/paymentService', () => ({
  paymentService: {
    initializeTransaction: vi.fn(),
    verifyPayment: vi.fn(),
    requestRefund: vi.fn(),
    linkTransactionToOrder: vi.fn(),
  },
}))
vi.mock('../../subscription/services/subscriptionService', () => ({
  subscriptionService: {
    createSubscription: vi.fn(),
    checkSimActive: vi.fn(),
    createOrder: vi.fn(),
    storePendingOrder: vi.fn(),
  },
}))
vi.mock('../../auth/flow/signupOrders', () => ({
  placeDirectSignupOrder: vi.fn(),
  startSignupOrderPayment: vi.fn(),
}))
vi.mock('../../../lib/sentry-logger', () => ({ log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }))
vi.mock('../../analytics/services/analyticsService', () => ({ trackPurchase: vi.fn(), trackBeginCheckout: vi.fn() }))

const initialize = vi.mocked(paymentService.initializeTransaction)
const verify = vi.mocked(paymentService.verifyPayment)
const refund = vi.mocked(paymentService.requestRefund)
const createSubscription = vi.mocked(subscriptionService.createSubscription)
const checkSimActive = vi.mocked(subscriptionService.checkSimActive)
const createOrder = vi.mocked(subscriptionService.createOrder)
const storePendingOrder = vi.mocked(subscriptionService.storePendingOrder)
const placeOrder = vi.mocked(placeDirectSignupOrder)
const startOrderPayment = vi.mocked(startSignupOrderPayment)
const resumeTransaction = vi.fn()

/** Stands in for the Paystack popup script loaded by the page. */
class FakePaystackPop {
  resumeTransaction = resumeTransaction
}

const address = {
  streetNo: '12',
  streetName: 'Protea Street',
  suburb: 'Pearly Beach',
  city: 'Gansbaai',
  stateOrProvince: 'Western Cape',
  postCode: '7220',
  country: 'South Africa',
}

const ricaData: RicaData = {
  address,
  customerInfo: { firstname: 'Thandi', lastname: 'Mokoena', billEmail: 'thandi@example.co.za', phoneNumber: '0612345678' },
}

const signupPlan: SelectedPackage = {
  productId: '7029225P',
  simPackageProductId: '7023225P',
  name: 'Limes130',
  price: 128,
  priceInCents: 12800,
  deliveryCents: 7200,
  packageType: 'contract',
  simStatus: 'needs-sim',
  planChargeType: 'once-off',
  isSignupPlan: true,
  signupPlanId: 'plan-guid',
}

const serverOrder: SignupOrder = {
  orderId: 'order-1',
  planId: 'plan-guid',
  simType: 'physical',
  planPriceCents: 9900,
  simPriceCents: 2900,
  deliveryFeeCents: 7200,
  discountPercent: 0,
  totalCents: 12800 + 7200,
  priceChanged: false,
}

function renderPayment(selectedPackage: SelectedPackage, rica: RicaData | undefined = ricaData) {
  return renderHook(() => useShippingPayment(selectedPackage, rica, undefined, vi.fn()))
}

async function pay(hook: ReturnType<typeof renderPayment>) {
  await act(async () => {
    await hook.result.current.initializePayment()
  })
}

async function confirmPopup() {
  const options = resumeTransaction.mock.calls[0][1] as { onSuccess: (t: Record<string, unknown>) => Promise<void> }
  await act(async () => {
    await options.onSuccess({ reference: 'REF-1' })
  })
}

describe('useShippingPayment', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    clearSignupOrder()
    vi.stubGlobal('PaystackPop', FakePaystackPop)
    initialize.mockResolvedValue({
      success: true,
      data: { authorization_url: 'https://paystack.test/x', access_code: 'AC-1', reference: 'REF-1' },
    } as Awaited<ReturnType<typeof paymentService.initializeTransaction>>)
    verify.mockResolvedValue({ success: true, message: 'ok' })
    refund.mockResolvedValue({ success: true, message: 'ok' })
    createSubscription.mockResolvedValue({ detail: { msisdn: '27612345678' } })
    checkSimActive.mockResolvedValue({ msisdn: '27612345678', isActive: false, hasPendingOrders: false, message: '' })
    storePendingOrder.mockResolvedValue({} as never)
    placeOrder.mockResolvedValue(serverOrder)
    startOrderPayment.mockResolvedValue({ accessCode: 'AC-ORDER', reference: 'REF-1' })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('a catalogue signup plan', () => {
    it('places a server-priced order with the account address and pays it through the order, never the top-up start', async () => {
      await pay(renderPayment(signupPlan))

      expect(placeOrder).toHaveBeenCalledWith({
        planId: 'plan-guid',
        simOption: 'physical',
        iccid: undefined,
        deliveryAddress: address,
      })
      expect(startOrderPayment).toHaveBeenCalledWith('order-1')
      expect(resumeTransaction).toHaveBeenCalledWith('AC-ORDER', expect.any(Object))
      expect(initialize).not.toHaveBeenCalled()
    })

    it('creates the line from the order after payment and stops: no SIM check, plan order or monthly setup', async () => {
      const hook = renderPayment(signupPlan)
      await pay(hook)
      await confirmPopup()

      await waitFor(() => expect(hook.result.current.paymentSuccess).toBe(true))
      expect(verify).toHaveBeenCalledWith({ reference: 'REF-1', saveCard: true })
      expect(createSubscription).toHaveBeenCalledWith({ productId: '7023225P', eSim: false, address: [] })
      expect(checkSimActive).not.toHaveBeenCalled()
      expect(createOrder).not.toHaveBeenCalled()
      expect(storePendingOrder).not.toHaveBeenCalled()
      expect(getSignupOrder()).toBeNull()
    })

    it('shows the new total when the server price differs, and pays it on the next press with the same order', async () => {
      placeOrder.mockResolvedValue({ ...serverOrder, totalCents: 21000 })
      const hook = renderPayment(signupPlan)

      await pay(hook)
      expect(hook.result.current.priceNotice).toBe('The total is now R210. Press Pay to continue at this price.')
      expect(startOrderPayment).not.toHaveBeenCalled()

      await pay(hook)
      expect(placeOrder).toHaveBeenCalledTimes(1)
      expect(startOrderPayment).toHaveBeenCalledWith('order-1')
      expect(hook.result.current.priceNotice).toBeNull()
    })

    it('stops before ordering when the account address is incomplete', async () => {
      const hook = renderPayment(signupPlan, { ...ricaData, address: { ...address, suburb: undefined } })
      await pay(hook)

      expect(hook.result.current.verificationError).toMatch(/delivery address is incomplete/)
      expect(placeOrder).not.toHaveBeenCalled()
    })

    it('shows the server reason when the order is refused', async () => {
      placeOrder.mockRejectedValue(
        Object.assign(new Error('HTTP 409'), {
          isAxiosError: true,
          response: { status: 409, data: { error: 'RICA_REQUIRED', message: 'Complete RICA before ordering another SIM.' } },
        }),
      )
      const hook = renderPayment(signupPlan)
      await pay(hook)

      expect(hook.result.current.verificationError).toBe('Complete RICA before ordering another SIM.')
      expect(resumeTransaction).not.toHaveBeenCalled()
    })

    it('requests a refund and reports it when the line cannot be created', async () => {
      createSubscription.mockRejectedValue(new Error('MVNX down'))
      const hook = renderPayment(signupPlan)
      await pay(hook)
      await confirmPopup()

      await waitFor(() => expect(hook.result.current.refundRequested).toBe(true))
      expect(refund).toHaveBeenCalledWith(expect.objectContaining({ transactionReference: 'REF-1' }))
      expect(hook.result.current.verificationError).toMatch(/refund has been requested/)
      expect(hook.result.current.paymentSuccess).toBe(false)
    })
  })

  it('still checks the SIM and stores the plan order for any other package', async () => {
    const legacy: SelectedPackage = {
      productId: '40021',
      simPackageProductId: '7023225P',
      name: 'Combo',
      price: 99,
      packageType: 'contract',
      simStatus: 'needs-sim',
      planChargeType: 'once-off',
    }
    const hook = renderPayment(legacy)
    await pay(hook)
    await confirmPopup()

    await waitFor(() => expect(hook.result.current.paymentSuccess).toBe(true))
    expect(initialize).toHaveBeenCalledWith({ productId: '40021', msisdn: null, amount: 9900 + 6500 })
    expect(placeOrder).not.toHaveBeenCalled()
    expect(checkSimActive).toHaveBeenCalledWith('27612345678')
    expect(storePendingOrder).toHaveBeenCalledWith(expect.objectContaining({ msisdn: '27612345678', productId: '40021' }))
  })
})
