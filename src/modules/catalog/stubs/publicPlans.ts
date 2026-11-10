/**
 * STUB: pre-login plan catalogue.
 *
 * The unauthenticated catalogue endpoint does not exist yet. These plans mirror the
 * marketing copy and are served through the same async shape the real call will use,
 * so swapping in the API means changing only `getPublicPlan` / `listPublicPlans`.
 */

export type PlanBadgeTone = 'lime' | 'pink'

export interface PublicPlanBadge {
  label: string
  tone: PlanBadgeTone
}

export interface PublicPlanFeature {
  label: string
  duration: string
}

export interface PublicPlan {
  id: string
  name: string
  priceCents: number
  features: PublicPlanFeature[]
  badge?: PublicPlanBadge
  /** First-purchase discount on the plan price, in percent. Stubbed to 0 until the real catalogue provides it. */
  firstPurchaseDiscountPercent?: number
  /** Backend product ID. Unknown for marketing plans until the real catalogue is wired up. */
  productId?: string
}

const PUBLIC_PLANS: PublicPlan[] = [
  {
    id: 'limes35',
    name: 'Limes35',
    priceCents: 2900,
    features: [{ label: 'R35 airtime', duration: '30 days' }],
    badge: { label: '20% MORE AIRTIME • 20%', tone: 'lime' },
  },
  {
    id: 'limes130',
    name: 'Limes130',
    priceCents: 9900,
    features: [{ label: 'R130 airtime', duration: '30 days' }],
    badge: { label: '30% MORE AIRTIME • 30%', tone: 'lime' },
  },
  {
    id: 'limes200',
    name: 'Limes200',
    priceCents: 16900,
    features: [{ label: 'R200 airtime', duration: '30 days' }],
    badge: { label: '20% MORE AIRTIME • 20%', tone: 'lime' },
  },
  {
    id: 'limes230',
    name: 'Limes230',
    priceCents: 19900,
    features: [{ label: 'R230 airtime', duration: '30 days' }],
    badge: { label: '30% MORE AIRTIME • 30%', tone: 'lime' },
  },
  {
    id: 'unlimited',
    name: 'LimesUnlimited',
    priceCents: 39900,
    features: [
      { label: 'Unlimited voice', duration: '30 days' },
      { label: '10GB data', duration: '30 days' },
    ],
    badge: { label: '% BEST VALUE', tone: 'pink' },
  },
]

export function formatRands(cents: number): string {
  const rands = cents / 100
  return `R${Number.isInteger(rands) ? rands : rands.toFixed(2)}`
}

export async function listPublicPlans(): Promise<PublicPlan[]> {
  return PUBLIC_PLANS
}

export async function getPublicPlan(id: string): Promise<PublicPlan | null> {
  return PUBLIC_PLANS.find((plan) => plan.id === id) ?? null
}

/** Synchronous accessors for static marketing sections that render before any async load. */
export const publicPlansSync = {
  list: (): PublicPlan[] => PUBLIC_PLANS,
  get: (id: string): PublicPlan | null => PUBLIC_PLANS.find((plan) => plan.id === id) ?? null,
}

export function configurePathForPlan(planId: string): string {
  return `/subscriptions/${encodeURIComponent(planId)}/configure`
}
