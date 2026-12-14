import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '../../../config/api'
import { placeDirectSignupOrder, startSignupOrderPayment, toSignupOrder } from './signupOrders'
import { clearSignupOrder, getSignupOrder } from './signupOrderStore'
import { clearCustomPlan, saveCustomPlan } from './customPlanStore'

vi.mock('../../../config/api', () => ({ apiClient: { post: vi.fn() } }))

const post = vi.mocked(apiClient.post)

const orderBody = {
  orderId: 'order-1',
  planId: 'plan-guid',
  sim: { type: 'physical' },
  planPriceCents: 13410,
  simPriceCents: 9900,
  deliveryFeeCents: 6000,
  discountPercent: 10,
  totalCents: 29310,
  priceChanged: false,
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

describe('signupOrders', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearSignupOrder()
    post.mockReset()
  })

  describe('toSignupOrder', () => {
    it('reads the order body and keeps the ICCID only for a SIM in hand', () => {
      expect(toSignupOrder(orderBody, '8927078220008762165')).toEqual({
        orderId: 'order-1',
        planId: 'plan-guid',
        simType: 'physical',
        planPriceCents: 13410,
        simPriceCents: 9900,
        deliveryFeeCents: 6000,
        discountPercent: 10,
        totalCents: 29310,
        priceChanged: false,
      })
      expect(toSignupOrder({ ...orderBody, sim: { type: 'has-sim' } }, '8927078220008762165')?.iccid).toBe(
        '8927078220008762165',
      )
    })

    it('returns null for a body it cannot read', () => {
      expect(toSignupOrder({ orderId: 'order-1' })).toBeNull()
    })
  })

  describe('placeDirectSignupOrder', () => {
    it('sends the plan, SIM type and delivery address, then keeps the order for this tab', async () => {
      post.mockResolvedValue({ data: orderBody })

      const order = await placeDirectSignupOrder({ planId: 'plan-guid', simOption: 'physical', deliveryAddress: address })

      expect(post).toHaveBeenCalledWith('/signup/orders', {
        planId: 'plan-guid',
        sim: { type: 'physical', iccid: null, deliveryAddress: address },
      })
      expect(order.totalCents).toBe(29310)
      expect(getSignupOrder()).toEqual(order)
    })

    it('sends the ICCID and no address for a SIM in hand', async () => {
      post.mockResolvedValue({ data: { ...orderBody, sim: { type: 'has-sim' } } })

      const order = await placeDirectSignupOrder({ planId: 'plan-guid', simOption: 'has-sim', iccid: '8927078220008762165' })

      expect(post.mock.calls[0][1]).toEqual({
        planId: 'plan-guid',
        sim: { type: 'has-sim', iccid: '8927078220008762165', deliveryAddress: null },
      })
      expect(order.iccid).toBe('8927078220008762165')
    })

    it('sends a built plan as its rands per service, never prices or units', async () => {
      post.mockResolvedValue({ data: { ...orderBody, planId: 'custom', sim: { type: 'has-sim' } } })
      saveCustomPlan({ airtime: 30, data: 100, sms: 10, voice: 0, whatsapp: 0 })
      try {
        await placeDirectSignupOrder({ planId: 'custom', simOption: 'has-sim', iccid: '8927078220008762165' })
      } finally {
        clearCustomPlan()
      }

      expect(post.mock.calls[0][1]).toEqual({
        planId: 'custom',
        customPlan: { airtime: 30, data: 100, sms: 10, voice: 0, whatsapp: 0 },
        sim: { type: 'has-sim', iccid: '8927078220008762165', deliveryAddress: null },
      })
    })

    it('rejects a response it cannot read, keeping nothing', async () => {
      post.mockResolvedValue({ data: { nope: true } })
      await expect(placeDirectSignupOrder({ planId: 'plan-guid', simOption: 'has-sim' })).rejects.toThrow(
        'Unexpected order response',
      )
      expect(getSignupOrder()).toBeNull()
    })
  })

  describe('startSignupOrderPayment', () => {
    it('starts payment for the order and returns the popup access code and reference', async () => {
      post.mockResolvedValue({
        data: { success: true, data: { authorization_url: 'https://paystack.test/x', access_code: 'AC-1', reference: 'REF-1' } },
      })

      expect(await startSignupOrderPayment('order-1')).toEqual({ accessCode: 'AC-1', reference: 'REF-1' })
      expect(post).toHaveBeenCalledWith('/signup/orders/order-1/payment', {})
    })

    it('opens checkout when Paystack has not assigned a reference yet', async () => {
      post.mockResolvedValue({
        data: {
          success: true,
          data: { authorization_url: 'https://paystack.test/x', access_code: 'AC-1', reference: null },
        },
      })

      expect(await startSignupOrderPayment('order-1')).toEqual({ accessCode: 'AC-1', reference: null })
    })

    it('rejects a payment response without an access code', async () => {
      post.mockResolvedValue({ data: { success: false } })
      await expect(startSignupOrderPayment('order-1')).rejects.toThrow('Unexpected payment response')
    })
  })
})
