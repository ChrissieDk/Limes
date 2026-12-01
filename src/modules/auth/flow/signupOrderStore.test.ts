import { beforeEach, describe, expect, it } from 'vitest'
import { clearSignupOrder, getSignupOrder, saveSignupOrder, type SignupOrder } from './signupOrderStore'

const order: SignupOrder = {
  orderId: 'order-1',
  planId: 'limes130',
  simType: 'esim',
  planPriceCents: 9900,
  simPriceCents: 2900,
  deliveryFeeCents: 0,
  discountPercent: 10,
  totalCents: 12800,
  priceChanged: false,
}

describe('signupOrderStore', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearSignupOrder()
  })

  it('keeps the claimed order for this tab', () => {
    expect(getSignupOrder()).toBeNull()
    saveSignupOrder(order)
    expect(getSignupOrder()).toEqual(order)
    clearSignupOrder()
    expect(getSignupOrder()).toBeNull()
  })

  it('ignores a stored value that does not match the order shape', () => {
    sessionStorage.setItem('limes_signup_order', JSON.stringify({ orderId: 'order-1', totalCents: 'lots' }))
    expect(getSignupOrder()).toBeNull()
  })

  it('ignores stored text that is not JSON', () => {
    sessionStorage.setItem('limes_signup_order', '{not json')
    expect(getSignupOrder()).toBeNull()
  })
})
