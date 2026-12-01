import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildCustomPlan,
  clearCustomPlan,
  CUSTOM_PLAN_ID,
  getCustomPlan,
  saveCustomPlan,
  type CustomPlanAllocation,
} from './customPlanStore'
import { getPlanForFlow } from './planLookup'

vi.mock('../../catalog/services/publicPlans', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../catalog/services/publicPlans')>()
  const { TEST_CATALOGUE } = await import('../../../test/publicCatalogue')
  return { ...actual, loadPublicPlanCatalogue: vi.fn(async () => TEST_CATALOGUE) }
})

const allocation: CustomPlanAllocation = { airtime: 30, data: 100, sms: 10, voice: 10, whatsapp: 0 }

describe('customPlanStore', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearCustomPlan()
  })

  it('round-trips a saved allocation', () => {
    saveCustomPlan(allocation)
    expect(getCustomPlan()).toEqual(allocation)
  })

  it('rejects tampered or empty values', () => {
    sessionStorage.setItem('limes_custom_plan', JSON.stringify({ ...allocation, data: 5000 }))
    expect(getCustomPlan()).toBeNull()
    sessionStorage.setItem('limes_custom_plan', JSON.stringify({ airtime: 0, data: 0, sms: 0, voice: 0, whatsapp: 0 }))
    expect(getCustomPlan()).toBeNull()
    sessionStorage.setItem('limes_custom_plan', '{nope')
    expect(getCustomPlan()).toBeNull()
  })

  it('presents the built plan like a fixed plan', () => {
    const plan = buildCustomPlan(allocation)
    expect(plan).toMatchObject({ id: CUSTOM_PLAN_ID, name: 'Your own plan', priceCents: 15000 })
    expect(plan.features.map((f) => f.label)).toEqual([
      'Airtime: R30',
      expect.stringMatching(/^Mobile data: /),
      expect.stringMatching(/^Voice: /),
      expect.stringMatching(/^SMS: /),
    ])
  })

  it('resolves the custom plan for the flow only when one was built', async () => {
    expect(await getPlanForFlow(CUSTOM_PLAN_ID)).toBeNull()
    saveCustomPlan(allocation)
    expect((await getPlanForFlow(CUSTOM_PLAN_ID))?.plan.priceCents).toBe(15000)
    expect((await getPlanForFlow('limes130'))?.plan.name).toBe('Limes130')
    expect((await getPlanForFlow('limes130'))?.fees).toEqual({ simPriceCents: 2900, deliveryFeeCents: 6500 })
    expect(await getPlanForFlow('unknown')).toBeNull()
  })
})
