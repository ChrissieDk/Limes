import { useEffect, useState } from 'react'
import type { PackageSelection } from './packageSelectionStore'
import { CUSTOM_PLAN_ID } from './customPlanStore'
import { saveSignupDraft, type SignupDraftQuote } from './signupApi'
import { clearQuote, getQuoteFor, saveQuote } from './signupQuoteStore'

export type SignupQuoteState =
  | { status: 'idle'; quote: null }
  | { status: 'loading'; quote: null }
  | { status: 'ready'; quote: SignupDraftQuote }
  | { status: 'failed'; quote: null }

const IDLE: SignupQuoteState = { status: 'idle', quote: null }

/**
 * Saves the guest's draft and returns the server's price quote for it.
 *
 * Best effort: if the draft can't be saved (plan not in the server catalogue yet, network, rate
 * limit) the state is `failed` and callers keep showing local prices. `enabled` is false for
 * signed-in customers, who don't use a guest session, and the custom plan has no server plan.
 */
export function useSignupQuote(selection: PackageSelection | null, enabled: boolean): SignupQuoteState {
  const planId = selection?.planId
  const simOption = selection?.simOption
  const iccid = selection?.iccid
  const active = enabled && !!planId && !!simOption && planId !== CUSTOM_PLAN_ID
  const cached = active ? getQuoteFor({ planId, simOption, iccid }) : null

  const [fetched, setFetched] = useState<{ forKey: string; state: SignupQuoteState } | null>(null)
  const key = `${planId}|${simOption}|${iccid ?? ''}`

  useEffect(() => {
    if (!active || cached) return
    let cancelled = false
    saveSignupDraft({ planId, simOption, iccid })
      .then((quote) => {
        saveQuote({ planId, simOption, iccid }, quote)
        if (!cancelled) setFetched({ forKey: key, state: { status: 'ready', quote } })
      })
      .catch(() => {
        clearQuote()
        if (!cancelled) setFetched({ forKey: key, state: { status: 'failed', quote: null } })
      })
    return () => {
      cancelled = true
    }
  }, [active, cached, planId, simOption, iccid, key])

  if (!active) return IDLE
  if (cached) return { status: 'ready', quote: cached }
  if (fetched?.forKey === key) return fetched.state
  return { status: 'loading', quote: null }
}
