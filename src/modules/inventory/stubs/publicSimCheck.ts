/**
 * STUB: pre-login SIM (ICCID) availability check.
 *
 * The real call is the same `GET /resources/inventory/sim/{iccid}` as
 * `inventoryService.checkSim`, just without the auth header. Until that endpoint is
 * available this resolves locally with the same `SimCheckOutcome` contract.
 *
 * Test ICCIDs (19 digits): ending in 0000 -> RESERVED, ending in 9999 -> NOT_FOUND.
 */
import { SIM_CHECK_MESSAGES, type SimCheckOutcome } from '../services/inventoryService'

export const ICCID_PATTERN = /^\d{19,20}$/

export function normalizeIccid(value: string): string {
  return value.replace(/[\s-]/g, '')
}

export function isValidIccidFormat(value: string): boolean {
  return ICCID_PATTERN.test(normalizeIccid(value))
}

const STUB_DELAY_MS = 600

export async function checkSimPublic(iccid: string): Promise<SimCheckOutcome> {
  const normalized = normalizeIccid(iccid)
  await new Promise((resolve) => setTimeout(resolve, STUB_DELAY_MS))

  if (!ICCID_PATTERN.test(normalized) || normalized.endsWith('9999')) {
    return { ok: false, status: 'NOT_FOUND', message: SIM_CHECK_MESSAGES.NOT_FOUND }
  }
  if (normalized.endsWith('0000')) {
    return { ok: false, status: 'RESERVED', message: SIM_CHECK_MESSAGES.RESERVED }
  }
  return {
    ok: true,
    status: 'AVAILABLE',
    record: { simType: 'PHYSICAL', iccid: normalized, imsi: '', status: 'AVAILABLE', isAvailable: true },
  }
}
