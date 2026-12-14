import { describe, expect, it } from 'vitest'
import { isEligibleForDirectPurchase, selectedPackageFromPlan, signupAddressFromRica } from './directPurchase'
import type { FlowPlan } from './planLookup'
import type { User } from '../../../types'

const line = {
  msisdn: '27612345678',
  hasActiveSubscription: true,
  isAutoRenewing: false,
  subscriptionStatus: 'active',
  nextPaymentDate: '',
  productId: '7027225P',
  amountInCents: 9900,
}
const user = (overrides: Partial<User>): User => ({
  id: '1',
  externalId: 'x',
  emailAddress: 'a@b.co',
  displayName: 'A',
  ...overrides,
})

const flow: FlowPlan = {
  plan: {
    id: 'limes130',
    productId: '40002',
    name: 'Limes130',
    priceCents: 9900,
    features: [
      { label: 'R130 airtime', duration: '30 days' },
      { label: '1GB data', duration: '30 days' },
    ],
  },
  fees: { simPriceCents: 2900, deliveryFeeCents: 6500 },
}

describe('isEligibleForDirectPurchase', () => {
  it('needs RICA completed and at least one line', () => {
    expect(isEligibleForDirectPurchase(user({ ricaComplete: true, msisdns: [line] }))).toBe(true)
    expect(isEligibleForDirectPurchase(user({ ricaComplete: false, msisdns: [line] }))).toBe(false)
    expect(isEligibleForDirectPurchase(user({ ricaComplete: true, msisdns: [] }))).toBe(false)
    expect(isEligibleForDirectPurchase(user({ msisdns: [line] }))).toBe(false)
  })
})

describe('selectedPackageFromPlan', () => {
  it('prices a delivered SIM as plan plus SIM fee, with the catalogue delivery fee alongside', () => {
    expect(selectedPackageFromPlan(flow, 'physical')).toEqual({
      productId: '40002',
      simPackageProductId: '7023225P',
      name: 'Limes130',
      price: 128,
      priceInCents: 12800,
      deliveryCents: 6500,
      packageType: 'contract',
      simStatus: 'needs-sim',
      planChargeType: 'once-off',
      isSignupPlan: true,
      signupPlanId: 'limes130',
      features: { description: 'R130 airtime, 1GB data' },
    })
  })

  it('charges only the plan for a SIM in hand and carries its ICCID', () => {
    expect(selectedPackageFromPlan(flow, 'has-sim', '8927078220008762165')).toMatchObject({
      simPackageProductId: '7027225P',
      price: 99,
      priceInCents: 9900,
      deliveryCents: 0,
      simStatus: 'has-sim',
      iccid: '8927078220008762165',
    })
  })

  it('charges the full plan price: an existing customer adding a SIM gets no first-purchase discount', () => {
    const discounted = { ...flow, plan: { ...flow.plan, firstPurchaseDiscountPercent: 10 } }
    expect(selectedPackageFromPlan(discounted, 'has-sim')?.priceInCents).toBe(9900)
    expect(selectedPackageFromPlan(discounted, 'physical')?.priceInCents).toBe(9900 + 2900)
  })

  it('offers a built plan, which the server prices from its own amounts', () => {
    const built = { ...flow, plan: { ...flow.plan, id: 'custom', productId: undefined } }
    const selected = selectedPackageFromPlan(built, 'physical')
    expect(selected.signupPlanId).toBe('custom')
    expect(selected.isSignupPlan).toBe(true)
    expect(selected.productId).toBeTruthy()
  })
})

describe('signupAddressFromRica', () => {
  const address = {
    streetNo: '12',
    streetName: 'Protea Street',
    suburb: 'Pearly Beach',
    city: 'Gansbaai',
    stateOrProvince: 'Western Cape',
    postCode: '7220',
    country: 'South Africa',
  }

  it('copies a complete account address', () => {
    expect(signupAddressFromRica(address)).toEqual(address)
  })

  it('refuses an address with a missing part, because the server requires every field', () => {
    expect(signupAddressFromRica({ ...address, suburb: undefined })).toBeNull()
    expect(signupAddressFromRica(undefined)).toBeNull()
  })
})
