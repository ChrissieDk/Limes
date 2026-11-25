import { SHIPPING_COST_CENTS, SIM_CARD_COST_CENTS } from '../../../constants/shipping'
import type { PublicPlan } from '../../catalog/stubs/publicPlans'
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

const SIM_LINES: Record<SimOption, CartSimLine> = {
  esim: {
    title: 'I want a Limes eSIM',
    description: 'Activate Limes on your eSIM-enabled phone',
    priceCents: 0,
  },
  physical: {
    title: 'I want a physical Limes SIM',
    description: 'Insert into your device',
    priceCents: SIM_CARD_COST_CENTS,
  },
  'has-sim': {
    title: 'I already have a physical Limes SIM',
    description: 'Limes SIM card already in hand',
    priceCents: 0,
  },
}

export function buildCartTotals(plan: PublicPlan, simOption: SimOption): CartTotals {
  const sim = SIM_LINES[simOption]
  const deliveryCents = simOption === 'physical' ? SHIPPING_COST_CENTS : 0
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
