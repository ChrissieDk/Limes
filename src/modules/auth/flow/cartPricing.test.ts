import { describe, expect, it } from 'vitest'
import { applyQuote, buildCartTotals } from './cartPricing'
import type { PublicPlan, PublicPlanFees } from '../../catalog/services/publicPlans'

const plan: PublicPlan = {
  id: 'limes130',
  productId: '40002',
  name: 'Limes130',
  priceCents: 9900,
  features: [{ label: 'R130 airtime', duration: '30 days' }],
}

// Fees as served by the catalogue, not the constants in `constants/shipping`.
const fees: PublicPlanFees = { simPriceCents: 2900, deliveryFeeCents: 6500 }

describe('buildCartTotals', () => {
  it('adds the SIM fee and delivery fee for a physical SIM (R99 + R29 + R65 = R193)', () => {
    const totals = buildCartTotals(plan, 'physical', fees)
    expect(totals.sim.priceCents).toBe(2900)
    expect(totals.deliveryCents).toBe(6500)
    expect(totals.dueTodayCents).toBe(19300)
    expect(totals.monthlyCents).toBe(9900)
  })

  it('takes the SIM and delivery amounts from the fees it is given', () => {
    const totals = buildCartTotals(plan, 'physical', { simPriceCents: 3100, deliveryFeeCents: 7200 })
    expect(totals.sim.priceCents).toBe(3100)
    expect(totals.deliveryCents).toBe(7200)
    expect(totals.dueTodayCents).toBe(9900 + 3100 + 7200)
  })

  it('charges the SIM fee for eSIM, as the server quote does, and no delivery', () => {
    const totals = buildCartTotals(plan, 'esim', fees)
    expect(totals.sim.priceCents).toBe(2900)
    expect(totals.deliveryCents).toBe(0)
    expect(totals.dueTodayCents).toBe(9900 + 2900)
  })

  it('charges only the plan for a SIM already in hand', () => {
    const totals = buildCartTotals(plan, 'has-sim', fees)
    expect(totals.sim.priceCents).toBe(0)
    expect(totals.dueTodayCents).toBe(9900)
  })

  it('applies the first purchase discount to the plan only', () => {
    const totals = buildCartTotals({ ...plan, firstPurchaseDiscountPercent: 10 }, 'physical', fees)
    expect(totals.discountCents).toBe(990)
    expect(totals.dueTodayCents).toBe(19300 - 990)
    expect(totals.monthlyCents).toBe(9900)
  })
})

describe('applyQuote', () => {
  it('replaces local amounts with the server quote and keeps the SIM wording', () => {
    const local = buildCartTotals(plan, 'physical', fees)
    const totals = applyQuote(local, {
      planId: 'limes130',
      sim: { type: 'physical', iccid: null, deliveryAddress: null },
      planPriceCents: 10500,
      simPriceCents: 3000,
      deliveryFeeCents: 7000,
      discountPercent: 10,
      totalCents: 19450,
    })
    expect(totals).toMatchObject({
      planCents: 10500,
      deliveryCents: 7000,
      discountPercent: 10,
      discountCents: 1050,
      dueTodayCents: 19450,
      monthlyCents: 10500,
    })
    expect(totals.sim).toEqual({ ...local.sim, priceCents: 3000 })
  })
})
