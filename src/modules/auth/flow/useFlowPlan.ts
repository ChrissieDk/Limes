import { useCallback, useEffect, useState } from 'react'
import { getPlanForFlow, type FlowPlan } from './planLookup'

export type FlowPlanState =
  | { status: 'missing'; flow: null; retry: () => void }
  | { status: 'loading'; flow: null; retry: () => void }
  | { status: 'error'; flow: null; retry: () => void }
  | { status: 'ready'; flow: FlowPlan; retry: () => void }

type Outcome = { key: string; flow: FlowPlan | null } | { key: string; failed: true }

/**
 * Loads the plan for a purchase-flow page. `missing` means there is no such plan (or no plan id),
 * `error` means the catalogue could not be loaded and can be retried.
 */
export function useFlowPlan(planId: string | undefined): FlowPlanState {
  const [attempt, setAttempt] = useState(0)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const key = `${planId ?? ''}|${attempt}`

  useEffect(() => {
    if (!planId) return
    let cancelled = false
    getPlanForFlow(planId)
      .then((flow) => {
        if (!cancelled) setOutcome({ key, flow })
      })
      .catch(() => {
        if (!cancelled) setOutcome({ key, failed: true })
      })
    return () => {
      cancelled = true
    }
  }, [planId, key])

  const retry = useCallback(() => setAttempt((current) => current + 1), [])

  if (!planId) return { status: 'missing', flow: null, retry }
  if (outcome?.key !== key) return { status: 'loading', flow: null, retry }
  if ('failed' in outcome) return { status: 'error', flow: null, retry }
  if (outcome.flow === null) return { status: 'missing', flow: null, retry }
  return { status: 'ready', flow: outcome.flow, retry }
}
