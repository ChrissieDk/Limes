import { beforeEach, describe, expect, it, vi } from 'vitest'
import { publicApiClient } from '../../../config/publicApi'
import {
  configurePathForPlan,
  formatRands,
  loadPublicPlanCatalogue,
  resetPublicPlanCatalogueCache,
} from './publicPlans'

vi.mock('../../../config/publicApi', () => ({ publicApiClient: { get: vi.fn() } }))

const get = vi.mocked(publicApiClient.get)

const body = {
  currency: 'ZAR',
  simPriceCents: 2900,
  deliveryFeeCents: 6500,
  plans: [
    {
      id: 'g-1',
      productId: '40002',
      name: 'Limes130',
      priceCents: 9900,
      features: [{ label: 'R130 airtime', duration: '30 days' }],
      badge: { label: 'FIRST MONTH', tone: 'promo' },
      firstPurchaseDiscountPercent: 10,
    },
    {
      id: 'g-2',
      productId: '40003',
      name: 'Unlimited',
      priceCents: 39900,
      features: [],
    },
  ],
}

describe('loadPublicPlanCatalogue', () => {
  beforeEach(() => {
    get.mockReset()
    resetPublicPlanCatalogueCache()
  })

  it('maps the response, leaving out optional fields that are absent', async () => {
    get.mockResolvedValue({ data: body })

    const catalogue = await loadPublicPlanCatalogue()

    expect(get).toHaveBeenCalledWith('/public/catalog/plans')
    expect(catalogue.simPriceCents).toBe(2900)
    expect(catalogue.deliveryFeeCents).toBe(6500)
    expect(catalogue.plans[0]).toEqual({
      id: 'g-1',
      productId: '40002',
      name: 'Limes130',
      priceCents: 9900,
      features: [{ label: 'R130 airtime', duration: '30 days' }],
      badge: { label: 'FIRST MONTH', tone: 'pink' },
      firstPurchaseDiscountPercent: 10,
    })
    expect(catalogue.plans[1]).toEqual({
      id: 'g-2',
      productId: '40003',
      name: 'Unlimited',
      priceCents: 39900,
      features: [],
    })
  })

  it('uses the lime accent for every badge tone except promo', async () => {
    get.mockResolvedValue({
      data: { ...body, plans: [{ ...body.plans[0], badge: { label: 'NEW', tone: 'info' } }] },
    })
    const catalogue = await loadPublicPlanCatalogue()
    expect(catalogue.plans[0].badge).toEqual({ label: 'NEW', tone: 'lime' })
  })

  it('loads once per tab and reuses the result', async () => {
    get.mockResolvedValue({ data: body })
    await loadPublicPlanCatalogue()
    await loadPublicPlanCatalogue()
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('rejects an unexpected response and does not keep the failure', async () => {
    get.mockResolvedValueOnce({ data: { plans: 'not a list' } })
    await expect(loadPublicPlanCatalogue()).rejects.toThrow('Unexpected plan catalogue response')

    get.mockResolvedValueOnce({ data: body })
    await expect(loadPublicPlanCatalogue()).resolves.toMatchObject({ simPriceCents: 2900 })
    expect(get).toHaveBeenCalledTimes(2)
  })

  it('does not keep a failed request either', async () => {
    get.mockRejectedValueOnce(new Error('offline'))
    await expect(loadPublicPlanCatalogue()).rejects.toThrow('offline')

    get.mockResolvedValueOnce({ data: body })
    await expect(loadPublicPlanCatalogue()).resolves.toMatchObject({ deliveryFeeCents: 6500 })
  })

  it('rejects a negative price as an unexpected response', async () => {
    get.mockResolvedValue({ data: { ...body, plans: [{ ...body.plans[0], priceCents: -1 }] } })
    await expect(loadPublicPlanCatalogue()).rejects.toThrow('Unexpected plan catalogue response')
  })
})

describe('formatRands and configurePathForPlan', () => {
  it('formats cents as rands and builds the configure path', () => {
    expect(formatRands(9900)).toBe('R99')
    expect(formatRands(9950)).toBe('R99.50')
    expect(configurePathForPlan('limes130')).toBe('/subscriptions/limes130/configure')
  })
})
