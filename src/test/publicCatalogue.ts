import type { PublicPlanCatalogue } from '../modules/catalog/services/publicPlans'

/**
 * Catalogue returned by the mocked `loadPublicPlanCatalogue`. Ids are short strings for readability;
 * the real ids are GUIDs served by `GET /api/public/catalog/plans`.
 */
export const TEST_CATALOGUE: PublicPlanCatalogue = {
  currency: 'ZAR',
  simPriceCents: 2900,
  deliveryFeeCents: 6500,
  plans: [
    {
      id: 'limes35',
      productId: '40001',
      name: 'Limes35',
      priceCents: 2900,
      features: [{ label: 'R35 airtime', duration: '30 days' }],
      badge: { label: '20% MORE AIRTIME • 20%', tone: 'lime' },
    },
    {
      id: 'limes130',
      productId: '40002',
      name: 'Limes130',
      priceCents: 9900,
      features: [{ label: 'R130 airtime', duration: '30 days' }],
      badge: { label: '30% MORE AIRTIME • 30%', tone: 'lime' },
      items: [
        { definitionCode: 'DATA', value: 1073741824, validityDays: 30, priceCents: 6000 },
        { definitionCode: 'GPA_CREDIT', value: 130, validityDays: 30, priceCents: 3900 },
      ],
    },
    {
      id: 'unlimited',
      productId: '40003',
      name: 'LimesUnlimited',
      priceCents: 39900,
      features: [
        { label: 'Unlimited voice', duration: '30 days' },
        { label: '10GB data', duration: '30 days' },
      ],
      badge: { label: 'BEST VALUE', tone: 'pink' },
    },
  ],
}
