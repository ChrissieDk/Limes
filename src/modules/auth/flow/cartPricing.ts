import type { PublicPlan, PublicPlanFees } from '../../catalog/services/publicPlans'
import type { SimOption } from './packageSelectionStore'
import type { SignupDraftQuote } from './signupApi'

export interface CartSimLine {
  title: string
  description: string
  priceCents: number
}

export interface CartTotals {
  planCents: number
  sim: CartSimLine
  deliveryCents: number
  discountPercent: number
  discountCents: number
  /** Everything charged at checkout today (first month + SIM + delivery - discount). */
  dueTodayCents: number
  /** What the plan costs each month after today. */
  monthlyCents: number
}

const SIM_COPY: Record<SimOption, Pick<CartSimLine, 'title' | 'description'>> = {
  esim: {
    title: 'I want a Limes eSIM',
    description: 'Activate Limes on your eSIM-enabled phone',
  },
  physical: {
    title: 'I want a physical Limes SIM',
    description: 'Insert into your device',
  },
  'has-sim': {
    title: 'I already have a physical Limes SIM',
    description: 'Limes SIM card already in hand',
  },
}

/**
 * Local estimate using the catalogue fees. Matches the server rule: a SIM fee applies to eSIM and
 * physical SIMs, delivery applies to physical SIMs only, and a SIM already in hand is free.
 * The server quote replaces this once the draft is saved (see `applyQuote`).
 */
export function buildCartTotals(plan: PublicPlan, simOption: SimOption, fees: PublicPlanFees): CartTotals {
  const sim: CartSimLine = {
    ...SIM_COPY[simOption],
    priceCents: simOption === 'has-sim' ? 0 : fees.simPriceCents,
  }
  const deliveryCents = simOption === 'physical' ? fees.deliveryFeeCents : 0
  const discountPercent = plan.firstPurchaseDiscountPercent ?? 0
  const discountCents = Math.round((plan.priceCents * discountPercent) / 100)
  return {
    planCents: plan.priceCents,
    sim,
    deliveryCents,
    discountPercent,
    discountCents,
    dueTodayCents: plan.priceCents + sim.priceCents + deliveryCents - discountCents,
    monthlyCents: plan.priceCents,
  }
}

/** Replaces the locally estimated amounts with the server's quote; the SIM wording is kept. */
export function applyQuote(totals: CartTotals, quote: SignupDraftQuote): CartTotals {
  return {
    ...totals,
    planCents: quote.planPriceCents,
    sim: { ...totals.sim, priceCents: quote.simPriceCents },
    deliveryCents: quote.deliveryFeeCents,
    discountPercent: quote.discountPercent,
    discountCents: quote.planPriceCents + quote.simPriceCents + quote.deliveryFeeCents - quote.totalCents,
    dueTodayCents: quote.totalCents,
    monthlyCents: quote.planPriceCents,
  }
}
