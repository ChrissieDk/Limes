import { useCallback, useEffect, useState } from 'react'
import { getDetailsDraft } from './detailsDraftStore'
import type { PackageSelection } from './packageSelectionStore'
import { customPlanRequest } from './customPlanStore'
import { fetchSignupSessionState, saveSignupDraft, signupAddressFrom, type SignupDraftQuote } from './signupApi'
import { isSignupSessionLost, SIGNUP_SESSION_LOST_MESSAGE } from './signupSession'
import { DETAILS_PATH, DOCUMENTS_PATH, type PostAuthRoute } from './postAuth'

export type CheckoutState =
  | { status: 'idle'; retry: () => void }
  | { status: 'loading'; retry: () => void }
  | { status: 'redirect'; route: PostAuthRoute; retry: () => void }
  | { status: 'error'; retry: () => void }
  | { status: 'ready'; quote: SignupDraftQuote; retry: () => void }

type Outcome = { key: string; state: 'redirect'; route: PostAuthRoute } | { key: string; state: 'error' } | { key: string; state: 'ready'; quote: SignupDraftQuote }

/**
 * Checks the guest session is complete on the server, then saves the order draft (with the delivery
 * address for a physical SIM) and returns the server's quote. Sends the customer back to the step they
 * have not finished. Read-only apart from the draft, so nothing is created before the details exist.
 */
export function useCheckoutState(selection: PackageSelection | null, enabled: boolean): CheckoutState {
  const [attempt, setAttempt] = useState(0)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const planId = selection?.planId ?? ''
  const simOption = selection?.simOption
  const iccid = selection?.iccid
  const active = enabled && !!selection
  // A built plan's amounts are part of the order: changing them in the builder quotes it again.
  const builtPlan = JSON.stringify(customPlanRequest(planId))
  const key = `${planId}|${builtPlan}|${simOption ?? ''}|${iccid ?? ''}|${attempt}`

  useEffect(() => {
    if (!active || !planId || !simOption) return
    let cancelled = false
    const run = async (): Promise<Outcome> => {
      const state = await fetchSignupSessionState()
      if (!state?.detailsSaved) return { key, state: 'redirect', route: { path: DETAILS_PATH } }
      if (!state.documents.id || !state.documents.poa) return { key, state: 'redirect', route: { path: DOCUMENTS_PATH } }

      const address = simOption === 'physical' ? signupAddressFrom(getDetailsDraft()) : null
      if (simOption === 'physical' && !address) return { key, state: 'redirect', route: { path: DETAILS_PATH } }

      const quote = await saveSignupDraft({ planId, simOption, iccid }, address)
      return { key, state: 'ready', quote }
    }
    run()
      .catch((err: unknown): Outcome => {
        if (isSignupSessionLost(err)) {
          return {
            key,
            state: 'redirect',
            route: { path: DETAILS_PATH, state: { flowError: SIGNUP_SESSION_LOST_MESSAGE } },
          }
        }
        return { key, state: 'error' }
      })
      .then((result) => {
        if (!cancelled) setOutcome(result)
      })
    return () => {
      cancelled = true
    }
  }, [active, key, planId, simOption, iccid])

  const retry = useCallback(() => setAttempt((current) => current + 1), [])

  if (!active) return { status: 'idle', retry }
  if (outcome?.key !== key) return { status: 'loading', retry }
  if (outcome.state === 'redirect') return { status: 'redirect', route: outcome.route, retry }
  if (outcome.state === 'error') return { status: 'error', retry }
  return { status: 'ready', quote: outcome.quote, retry }
}
