/**
 * Pre-login SIM (ICCID) availability check.
 *
 * Calls `POST /public/sims/availability` under a guest signup session. The server only
 * answers AVAILABLE, RESERVED or NOT_FOUND, rate-limits per IP, and caps each session at
 * 20 checks. The ICCID travels in the body and is never logged.
 */
import axios from 'axios'
import { publicApiClient } from '../../../config/publicApi'
import { withSignupSession } from '../../auth/flow/signupSession'
import { TurnstileError } from '../../auth/flow/turnstile'
import { SIM_CHECK_MESSAGES, type SimCheckOutcome } from '../services/inventoryService'

export const ICCID_PATTERN = /^\d{19,20}$/

const RATE_LIMITED_MESSAGE =
  "You've checked a lot of SIMs in a short time. Please wait a few minutes and try again."
const VERIFICATION_MESSAGE =
  "We couldn't complete the security check. Please refresh the page and try again."

export function normalizeIccid(value: string): string {
  return value.replace(/[\s-]/g, '')
}

export function isValidIccidFormat(value: string): boolean {
  return ICCID_PATTERN.test(normalizeIccid(value))
}

export async function checkSimPublic(iccid: string): Promise<SimCheckOutcome> {
  const normalized = normalizeIccid(iccid)
  // Malformed input can't exist in inventory; skip the call so it doesn't use up the session's check cap.
  if (!ICCID_PATTERN.test(normalized)) {
    return { ok: false, status: 'NOT_FOUND', message: SIM_CHECK_MESSAGES.NOT_FOUND }
  }

  try {
    const { data } = await withSignupSession((headers) =>
      publicApiClient.post<unknown>('/public/sims/availability', { iccid: normalized }, { headers }),
    )

    switch ((data as { status?: unknown } | null)?.status) {
      case 'AVAILABLE':
        return {
          ok: true,
          status: 'AVAILABLE',
          record: { simType: 'PHYSICAL', iccid: normalized, imsi: '', status: 'AVAILABLE', isAvailable: true },
        }
      case 'RESERVED':
        return { ok: false, status: 'RESERVED', message: SIM_CHECK_MESSAGES.RESERVED }
      case 'NOT_FOUND':
        return { ok: false, status: 'NOT_FOUND', message: SIM_CHECK_MESSAGES.NOT_FOUND }
      default:
        return { ok: false, status: 'INVALID_RESPONSE', message: SIM_CHECK_MESSAGES.INVALID_RESPONSE }
    }
  } catch (err) {
    if (err instanceof TurnstileError) {
      return { ok: false, status: 'UNKNOWN_ERROR', message: VERIFICATION_MESSAGE }
    }
    if (axios.isAxiosError(err)) {
      if (!err.response) return { ok: false, status: 'NETWORK_ERROR', message: SIM_CHECK_MESSAGES.NETWORK_ERROR }
      if (err.response.status === 400) {
        return { ok: false, status: 'NOT_FOUND', message: SIM_CHECK_MESSAGES.NOT_FOUND }
      }
      if (err.response.status === 429) {
        return { ok: false, status: 'UNKNOWN_ERROR', message: RATE_LIMITED_MESSAGE }
      }
      if (err.response.status >= 500) {
        return { ok: false, status: 'SERVER_ERROR', message: SIM_CHECK_MESSAGES.SERVER_ERROR }
      }
    }
    return { ok: false, status: 'UNKNOWN_ERROR', message: SIM_CHECK_MESSAGES.UNKNOWN_ERROR }
  }
}
