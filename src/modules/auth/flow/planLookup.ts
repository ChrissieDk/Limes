import { loadPublicPlanCatalogue, type PublicPlan, type PublicPlanFees } from '../../catalog/services/publicPlans'
import { buildCustomPlan, CUSTOM_PLAN_ID, getCustomPlan } from './customPlanStore'

export interface FlowPlan {
  plan: PublicPlan
  fees: PublicPlanFees
}

/**
 * Resolves the plan for the purchase flow: a catalogue plan, or the customer's built plan.
 * Resolves `null` when the plan does not exist. Rejects when the catalogue cannot be loaded,
 * so callers can show an error rather than treat it as an unknown plan.
 */
export async function getPlanForFlow(planId: string): Promise<FlowPlan | null> {
  const catalogue = await loadPublicPlanCatalogue()
  const fees = { simPriceCents: catalogue.simPriceCents, deliveryFeeCents: catalogue.deliveryFeeCents }

  if (planId === CUSTOM_PLAN_ID) {
    const allocation = getCustomPlan()
    return allocation ? { plan: buildCustomPlan(allocation), fees } : null
  }

  const plan = catalogue.plans.find((candidate) => candidate.id === planId)
  return plan ? { plan, fees } : null
}
