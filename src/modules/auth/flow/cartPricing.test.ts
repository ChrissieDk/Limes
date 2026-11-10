import { describe, expect, it } from 'vitest'
import { buildCartTotals } from './cartPricing'
import type { PublicPlan } from '../../catalog/stubs/publicPlans'

const plan: PublicPlan = {
  id: 'limes130',
  name: 'Limes130',
  priceCents: 9900,
  features: [{ label: 'R130 airtime', duration: '30 days' }],
}

describe('buildCartTotals', () => {
  it('adds SIM card and delivery for a physical SIM (R99 + R29 + R65 = R193)', () => {
    const totals = buildCartTotals(plan, 'physical')
    expect(totals.sim.priceCents).toBe(2900)
    expect(totals.deliveryCents).toBe(6500)
    expect(totals.dueTodayCents).toBe(19300)
    expect(totals.monthlyCents).toBe(9900)
  })

  it('charges only the plan for eSIM and SIM in hand', () => {
    expect(buildCartTotals(plan, 'esim').dueTodayCents).toBe(9900)
    expect(buildCartTotals(plan, 'has-sim').dueTodayCents).toBe(9900)
  })

  it('applies the first purchase discount to the plan only', () => {
    const totals = buildCartTotals({ ...plan, firstPurchaseDiscountPercent: 10 }, 'physical')
    expect(totals.discountCents).toBe(990)
    expect(totals.dueTodayCents).toBe(19300 - 990)
    expect(totals.monthlyCents).toBe(9900)
  })
})
