import { describe, expect, it } from 'vitest'
import { matchesDateQuery, transactionToNotification } from './notificationDates'
import type { Transaction } from '../components/dashboard/dashboardTypes'

describe('matchesDateQuery', () => {
  const ts = '17/10/2026  10:37'
  it.each(['', '17/10/2026', '17/10', '17-10', '2026', 'oct', 'October', '17 oct', '10:37'])('matches %j', (q) => {
    expect(matchesDateQuery(ts, q)).toBe(true)
  })
  it.each(['18/10', 'nov', '2025', '17 nov'])('rejects %j', (q) => {
    expect(matchesDateQuery(ts, q)).toBe(false)
  })
})

describe('transactionToNotification', () => {
  const tx = {
    id: '1', reference: 'REF1', amountInCents: 9900, amountInRands: 99, currency: 'ZAR', status: 'success',
    channel: 'card', cardLast4: '4242', cardType: 'visa', paidAt: '2026-10-17T10:37:00', createdAt: '2026-10-17T10:36:00',
  } as Transaction
  it('maps a successful card payment', () => {
    const n = transactionToNotification(tx)
    expect(n.title).toBe('Successful payment')
    expect(n.body[0]).toBe('R99.00 paid via visa ending 4242.')
    expect(n.timestamp).toBe('17/10/2026  10:37')
    expect(n.success).toBe(true)
  })
  it('labels failed payments', () => {
    expect(transactionToNotification({ ...tx, status: 'failed' }).title).toBe('Payment failed')
  })
})
