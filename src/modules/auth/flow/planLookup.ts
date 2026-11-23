import { getPublicPlan, type PublicPlan } from '../../catalog/stubs/publicPlans'
import { buildCustomPlan, CUSTOM_PLAN_ID, getCustomPlan } from './customPlanStore'

/** Resolves the plan for the purchase flow: a fixed catalogue plan, or the customer's built plan. */
export async function getPlanForFlow(planId: string): Promise<PublicPlan | null> {
  if (planId === CUSTOM_PLAN_ID) {
    const allocation = getCustomPlan()
    return allocation ? buildCustomPlan(allocation) : null
  }
  return getPublicPlan(planId)
}
