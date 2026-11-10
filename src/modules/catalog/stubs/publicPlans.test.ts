import { describe, expect, it } from 'vitest'
import { configurePathForPlan, formatRands, getPublicPlan, listPublicPlans } from './publicPlans'

describe('publicPlans stub', () => {
  it('returns a plan with badge data by id', async () => {
    const plan = await getPublicPlan('limes130')
    expect(plan?.name).toBe('Limes130')
    expect(plan?.badge?.label).toContain('30% MORE AIRTIME')
  })

  it('returns null for an unknown plan', async () => {
    expect(await getPublicPlan('nope')).toBeNull()
  })

  it('has unique plan ids', async () => {
    const ids = (await listPublicPlans()).map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('formats cents as rands and builds the configure path', () => {
    expect(formatRands(9900)).toBe('R99')
    expect(formatRands(9950)).toBe('R99.50')
    expect(configurePathForPlan('limes130')).toBe('/subscriptions/limes130/configure')
  })
})
