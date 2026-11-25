import type { Balance } from '../../../../../types'

type Parts = Balance['formattedParts']

interface ParsedAmount {
  /** Currency or label in front of the number, e.g. "R". */
  prefix: string
  number: number
  /** What follows the number, e.g. "GB", "MB", "SMS". */
  unit: string
}

const AMOUNT = /^\s*([^\d\s-][^\d]*?)?\s*(-?\d+(?:\.\d+)?)\s*([^\d]*?)\s*$/
const CURRENCY = /^[R$€£]$/

const round2 = (n: number) => Math.round(n * 100) / 100

export function parseAmount(raw: string): ParsedAmount | null {
  const match = AMOUNT.exec(raw)
  if (!match) return null
  return { prefix: (match[1] ?? '').trim(), number: Number(match[2]), unit: match[3].trim() }
}

/**
 * A balance value as it should be shown. Values that already carry a unit ("20 GB", "R50") are
 * left alone; a bare number gets the currency symbol or the unit the API supplies.
 */
export function formatAmount(raw: string, parts: Parts): string {
  const parsed = parseAmount(raw)
  if (!parsed || parsed.prefix || parsed.unit) return raw
  if (CURRENCY.test(parts.symbol ?? '')) return `${parts.symbol}${raw}`
  return `${raw}${parts.append ?? ''}`
}

/** Data is shown in MB until it passes 1 GB, then in GB. */
function formatData(amount: number, unit: string): string {
  const megabytes = Math.round(unit.toUpperCase() === 'GB' ? amount * 1024 : amount)
  return megabytes >= 1024 ? `${round2(megabytes / 1024)} GB` : `${megabytes} MB`
}

/** How much of the balance has been used, e.g. "0 MB", "1.5 GB", "R0" or "20 SMS". */
export function formatUsed(parts: Parts): string {
  const total = parseAmount(parts.initialValue)
  const left = parseAmount(parts.value)
  // Total minus remaining is in the balance's own unit, which the API's `used` field doesn't state.
  const sameUnit = total && left && total.unit === left.unit && total.prefix === left.prefix
  const used = round2(sameUnit ? Math.max(0, total.number - left.number) : parts.used)

  const unit = total?.unit ?? ''
  if (/^(gb|mb)$/i.test(unit)) return formatData(used, unit)
  if (total?.prefix) return `${total.prefix}${used}`
  if (unit) return `${used} ${unit}`
  return formatAmount(String(used), parts)
}
