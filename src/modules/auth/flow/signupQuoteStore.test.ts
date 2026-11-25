import { beforeEach, describe, expect, it } from 'vitest'
import { clearQuote, getQuoteFor, saveQuote } from './signupQuoteStore'
import type { SignupDraftQuote } from './signupApi'

const quote: SignupDraftQuote = {
  planId: 'limes130',
  sim: { type: 'has-sim', iccid: '8927078220008762165', deliveryAddress: null },
  planPriceCents: 9900,
  simPriceCents: 0,
  deliveryFeeCents: 0,
  discountPercent: 0,
  totalCents: 9900,
}
const selection = { planId: 'limes130', simOption: 'has-sim', iccid: '8927078220008762165' } as const

describe('signupQuoteStore', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearQuote()
  })

  it('returns the quote for the selection it was saved for', () => {
    saveQuote(selection, quote)
    expect(getQuoteFor(selection)).toEqual(quote)
  })

  it.each([
    ['another plan', { ...selection, planId: 'limes200' }],
    ['another SIM option', { ...selection, simOption: 'esim' as const }],
    ['another ICCID', { ...selection, iccid: '8927078220008762166' }],
  ])('ignores the quote for %s', (_label, other) => {
    saveQuote(selection, quote)
    expect(getQuoteFor(other)).toBeNull()
  })

  it('ignores the ICCID unless the SIM is already in hand', () => {
    const esim = { planId: 'limes130', simOption: 'esim' } as const
    saveQuote(esim, { ...quote, sim: { type: 'esim', iccid: null, deliveryAddress: null } })
    expect(getQuoteFor({ ...esim, iccid: '8927078220008762165' })).not.toBeNull()
  })

  it('drops a corrupt stored value', () => {
    sessionStorage.setItem('limes_signup_quote', JSON.stringify({ key: selection, quote: { totalCents: 'x' } }))
    expect(getQuoteFor(selection)).toBeNull()
  })

  it('forgets the quote once cleared', () => {
    saveQuote(selection, quote)
    clearQuote()
    expect(getQuoteFor(selection)).toBeNull()
  })
})
