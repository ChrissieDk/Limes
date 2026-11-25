import type { PackageSelection } from './packageSelectionStore'
import { parseDraftQuote, type SignupDraftQuote } from './signupApi'

/**
 * The server's latest price quote for the guest's draft, kept in sessionStorage so the cart and
 * checkout show server prices across a refresh. It is only valid for the selection it was
 * requested for; any other selection means the quote is stale and is ignored.
 */

const STORAGE_KEY = 'limes_signup_quote'

type QuoteKey = Pick<PackageSelection, 'planId' | 'simOption' | 'iccid'>

interface StoredQuote {
  key: { planId: string; simOption: string; iccid: string }
  quote: SignupDraftQuote
}

const keyOf = ({ planId, simOption, iccid }: QuoteKey) => ({
  planId,
  simOption,
  iccid: simOption === 'has-sim' ? (iccid ?? '') : '',
})

let memoryQuote: StoredQuote | null = null

function read(): StoredQuote | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return memoryQuote
    const data = JSON.parse(raw) as { key?: StoredQuote['key']; quote?: unknown }
    const quote = parseDraftQuote(data.quote)
    if (!quote || !data.key) return null
    return { key: data.key, quote }
  } catch {
    return memoryQuote
  }
}

export function getQuoteFor(selection: QuoteKey): SignupDraftQuote | null {
  const stored = read()
  if (!stored) return null
  const key = keyOf(selection)
  const matches =
    stored.key.planId === key.planId && stored.key.simOption === key.simOption && stored.key.iccid === key.iccid
  return matches ? stored.quote : null
}

export function saveQuote(selection: QuoteKey, quote: SignupDraftQuote): void {
  memoryQuote = { key: keyOf(selection), quote }
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(memoryQuote))
  } catch {
    // memory copy stays authoritative
  }
}

export function clearQuote(): void {
  memoryQuote = null
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}
