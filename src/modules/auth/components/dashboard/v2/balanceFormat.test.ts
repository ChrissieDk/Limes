import { describe, expect, it } from 'vitest'
import { formatAmount, formatUsed, parseAmount } from './balanceFormat'
import type { Balance } from '../../../../../types'

const parts = (overrides: Partial<Balance['formattedParts']>): Balance['formattedParts'] => ({
  value: '0',
  initialValue: '0',
  formatted: '',
  progressPercent: 0,
  prepend: '',
  used: 0,
  symbol: '',
  ...overrides,
})

describe('parseAmount', () => {
  it.each([
    ['20 GB', { prefix: '', number: 20, unit: 'GB' }],
    ['8.2GB', { prefix: '', number: 8.2, unit: 'GB' }],
    ['R1111.11', { prefix: 'R', number: 1111.11, unit: '' }],
    ['1111.11', { prefix: '', number: 1111.11, unit: '' }],
    ['100 SMS', { prefix: '', number: 100, unit: 'SMS' }],
  ])('parses %s', (raw, expected) => {
    expect(parseAmount(raw)).toEqual(expected)
  })

  it('returns null when there is no number', () => {
    expect(parseAmount('unlimited')).toBeNull()
  })
})

describe('formatAmount', () => {
  it('leaves values that carry a unit alone', () => {
    expect(formatAmount('20 GB', parts({ symbol: 'GB', append: ' GB' }))).toBe('20 GB')
    expect(formatAmount('R50', parts({ symbol: 'R' }))).toBe('R50')
  })

  it('prefixes a bare number with a currency symbol', () => {
    expect(formatAmount('1111.11', parts({ symbol: 'R' }))).toBe('R1111.11')
  })

  it('appends the unit to a bare number when the symbol is not a currency', () => {
    expect(formatAmount('20', parts({ symbol: 'GB', append: ' GB' }))).toBe('20 GB')
  })
})

describe('formatUsed', () => {
  const data = (value: string, initialValue = '20 GB') => parts({ value, initialValue, symbol: 'GB', append: ' GB' })

  it('shows 0 MB for untouched data, not a symbol-mangled string', () => {
    expect(formatUsed(data('20 GB'))).toBe('0 MB')
  })

  it('stays in MB below 1 GB', () => {
    expect(formatUsed(data('19.5 GB'))).toBe('512 MB')
  })

  it('switches to GB once usage passes 1 GB', () => {
    expect(formatUsed(data('18.5 GB'))).toBe('1.5 GB')
    expect(formatUsed(data('19 GB'))).toBe('1 GB')
  })

  it('treats a total given in MB the same way', () => {
    expect(formatUsed(data('300 MB', '500 MB'))).toBe('200 MB')
    expect(formatUsed(data('100 MB', '2048 MB'))).toBe('1.9 GB')
  })

  it('never goes negative or shows float noise', () => {
    expect(formatUsed(data('21 GB'))).toBe('0 MB')
    expect(formatUsed(data('18.7 GB'))).toBe('1.3 GB')
  })

  it('uses the currency symbol for airtime', () => {
    expect(formatUsed(parts({ value: '1111.11', initialValue: '1111.11', symbol: 'R' }))).toBe('R0')
    expect(formatUsed(parts({ value: '30', initialValue: '50', symbol: 'R' }))).toBe('R20')
  })

  it('keeps units like SMS', () => {
    expect(formatUsed(parts({ value: '78 SMS', initialValue: '100 SMS' }))).toBe('22 SMS')
  })

  it('falls back to the API used field when the units differ', () => {
    expect(formatUsed({ ...data('200 MB', '2 GB'), used: 1.5 })).toBe('1.5 GB')
  })
})
