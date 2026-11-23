import type { Transaction } from '../components/dashboard/dashboardTypes'

const pad = (n: number) => String(n).padStart(2, '0')
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']

/** Formats an ISO date as "17/10/2026  10:37", the format notifications display. */
export function formatNotificationTimestamp(iso: string | null | undefined): string {
  const date = iso ? new Date(iso) : null
  if (!date || Number.isNaN(date.getTime())) return ''
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}  ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/**
 * True when the query matches the "dd/mm/yyyy  hh:mm" timestamp, e.g. "17/10", "2026", "oct", "17 october".
 * An empty query matches everything.
 */
export function matchesDateQuery(timestamp: string, query: string): boolean {
  const q = query.trim().toLowerCase().replace(/[-.]/g, '/').replace(/\s+/g, ' ')
  if (!q) return true
  const match = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(timestamp.trim())
  const monthName = match ? MONTHS[Number(match[2]) - 1] ?? '' : ''
  const day = match ? String(Number(match[1])) : ''
  const haystack = [
    timestamp.replace(/\s+/g, ' ').trim(),
    monthName && `${day} ${monthName} ${match?.[3]}`,
    monthName && `${monthName} ${match?.[3]}`,
    monthName.slice(0, 3),
  ]
    .filter(Boolean)
    .join(' | ')
    .toLowerCase()
  return haystack.includes(q)
}

const STATUS_TITLES: Record<Transaction['status'], string> = {
  success: 'Successful payment',
  pending: 'Payment pending',
  failed: 'Payment failed',
}

export interface TransactionNotification {
  id: string
  title: string
  body: string[]
  timestamp: string
  success: boolean
}

export function transactionToNotification(tx: Transaction): TransactionNotification {
  const amount = `R${(tx.amountInRands ?? tx.amountInCents / 100).toFixed(2)}`
  const method = tx.cardLast4 ? `${tx.cardType ?? 'Card'} ending ${tx.cardLast4}` : tx.channel
  return {
    id: `tx-${tx.id}`,
    title: STATUS_TITLES[tx.status] ?? 'Payment',
    body: [`${amount} paid via ${method}.`, `Reference: ${tx.reference}`],
    timestamp: formatNotificationTimestamp(tx.paidAt || tx.createdAt),
    success: tx.status === 'success',
  }
}
