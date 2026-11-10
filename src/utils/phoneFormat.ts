/**
 * Normalizes a phone number to digits-only for API requests.
 * Strips spaces, dashes, parentheses, and leading +.
 */
export function normalizeMsisdn(value: string): string {
  return value.replace(/\D/g, '')
}

/**
 * Formats a South African MSISDN for display, e.g. 27822007044 -> "082 200 7044".
 * Falls back to the input when it isn't a recognisable 10/11-digit number.
 */
export function formatMsisdnForDisplay(value: string): string {
  const digits = normalizeMsisdn(value)
  const local = digits.length === 11 && digits.startsWith('27') ? `0${digits.slice(2)}` : digits
  if (local.length !== 10) return value
  return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`
}
