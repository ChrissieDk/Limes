import { z } from 'zod'
import { publicApiClient } from '../../../config/publicApi'

export type PlanBadgeTone = 'lime' | 'pink'

export interface PublicPlanBadge {
  label: string
  tone: PlanBadgeTone
}

export interface PublicPlanFeature {
  label: string
  duration: string
}

/** One content of a plan (data, voice, SMS, airtime). `priceCents` is its share of the plan price. */
export interface PublicPlanItem {
  definitionCode: 'DATA' | 'VOICE' | 'SMS' | 'WHATSAPP' | 'GPA_CREDIT'
  value: number
  validityDays: number
  priceCents: number
}

export interface PublicPlan {
  /** Signup plan id from `GET /api/public/catalog/plans`. Custom plans use a local id. */
  id: string
  name: string
  priceCents: number
  features: PublicPlanFeature[]
  badge?: PublicPlanBadge
  /** What the plan delivers each month. Absent for a plan the API returned without contents. */
  items?: PublicPlanItem[]
  /** First-purchase discount on the plan price, in percent. */
  firstPurchaseDiscountPercent?: number
  /** Backend MVNX product id. Absent for the customer's own built plan. */
  productId?: string
}

export interface PublicPlanFees {
  simPriceCents: number
  deliveryFeeCents: number
}

export interface PublicPlanCatalogue extends PublicPlanFees {
  currency: string
  plans: PublicPlan[]
}

const featureSchema = z.object({ label: z.string(), duration: z.string() })

const badgeSchema = z.object({
  label: z.string(),
  tone: z.enum(['info', 'success', 'warning', 'promo']),
})

const itemSchema = z.object({
  definitionCode: z.enum(['DATA', 'VOICE', 'SMS', 'WHATSAPP', 'GPA_CREDIT']),
  value: z.number().nonnegative(),
  validityDays: z.number().int().nonnegative(),
  priceCents: z.number().int().nonnegative(),
})

const planSchema = z.object({
  id: z.string().min(1),
  productId: z.string().min(1),
  name: z.string(),
  priceCents: z.number().int().nonnegative(),
  features: z.array(featureSchema),
  badge: badgeSchema.optional(),
  items: z.array(itemSchema).optional(),
  firstPurchaseDiscountPercent: z.number().int().min(0).max(100).optional(),
})

const catalogueSchema = z.object({
  currency: z.string(),
  simPriceCents: z.number().int().nonnegative(),
  deliveryFeeCents: z.number().int().nonnegative(),
  plans: z.array(planSchema),
})

/** Promo badges use the pink accent; every other backend tone uses the lime accent. */
function badgeFrom(badge: z.infer<typeof badgeSchema>): PublicPlanBadge {
  return { label: badge.label, tone: badge.tone === 'promo' ? 'pink' : 'lime' }
}

let cachedCatalogue: Promise<PublicPlanCatalogue> | null = null

async function fetchCatalogue(): Promise<PublicPlanCatalogue> {
  const { data } = await publicApiClient.get<unknown>('/public/catalog/plans')
  const parsed = catalogueSchema.safeParse(data)
  if (!parsed.success) throw new Error('Unexpected plan catalogue response')
  return {
    currency: parsed.data.currency,
    simPriceCents: parsed.data.simPriceCents,
    deliveryFeeCents: parsed.data.deliveryFeeCents,
    plans: parsed.data.plans.map((plan) => ({
      id: plan.id,
      productId: plan.productId,
      name: plan.name,
      priceCents: plan.priceCents,
      features: plan.features,
      ...(plan.badge ? { badge: badgeFrom(plan.badge) } : {}),
      ...(plan.items ? { items: plan.items } : {}),
      ...(plan.firstPurchaseDiscountPercent !== undefined
        ? { firstPurchaseDiscountPercent: plan.firstPurchaseDiscountPercent }
        : {}),
    })),
  }
}

/**
 * Loads the public plan catalogue once per tab. A failed load is not cached, so the next
 * call retries. Rejects when the request or the response shape fails.
 */
export function loadPublicPlanCatalogue(): Promise<PublicPlanCatalogue> {
  if (!cachedCatalogue) {
    cachedCatalogue = fetchCatalogue().catch((err: unknown) => {
      cachedCatalogue = null
      throw err
    })
  }
  return cachedCatalogue
}

/** Test hook: forgets the cached catalogue so the next load hits the network again. */
export function resetPublicPlanCatalogueCache(): void {
  cachedCatalogue = null
}

export function formatRands(cents: number): string {
  const rands = cents / 100
  return `R${Number.isInteger(rands) ? rands : rands.toFixed(2)}`
}

export function configurePathForPlan(planId: string): string {
  return `/subscriptions/${encodeURIComponent(planId)}/configure`
}
