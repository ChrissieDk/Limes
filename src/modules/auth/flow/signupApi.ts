import axios from 'axios'
import { publicApiClient, SIGNUP_SESSION_HEADER } from '../../../config/publicApi'
import { withSignupSession, clearSignupSession, getStoredSignupSession } from './signupSession'
import { TurnstileError } from './turnstile'
import type { PackageSelection } from './packageSelectionStore'
import { parseStreetAddress, type PreLoginDetailsValues } from '../validation/preLoginDetailsSchema'

/**
 * Guest signup calls under `/public/signup-sessions/current`: customer details, the order
 * draft (the server prices it; client prices are ignored) and discarding the session.
 * Request bodies carry the ID number and ICCID, so nothing here is logged.
 */

export interface SignupDraftQuote {
  planId: string
  sim: { type: PackageSelection['simOption']; iccid: string | null; deliveryAddress: unknown }
  planPriceCents: number
  simPriceCents: number
  deliveryFeeCents: number
  discountPercent: number
  totalCents: number
}

const SIM_TYPES: readonly string[] = ['esim', 'physical', 'has-sim']
const isCents = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0

export function parseDraftQuote(data: unknown): SignupDraftQuote | null {
  if (typeof data !== 'object' || data === null) return null
  const { planId, sim, planPriceCents, simPriceCents, deliveryFeeCents, discountPercent, totalCents } =
    data as Record<string, unknown>
  const { type, iccid, deliveryAddress } = (sim ?? {}) as Record<string, unknown>
  if (typeof planId !== 'string' || !planId) return null
  if (typeof type !== 'string' || !SIM_TYPES.includes(type)) return null
  if (![planPriceCents, simPriceCents, deliveryFeeCents, discountPercent, totalCents].every(isCents)) return null
  return {
    planId,
    sim: {
      type: type as SignupDraftQuote['sim']['type'],
      iccid: typeof iccid === 'string' ? iccid : null,
      deliveryAddress: deliveryAddress ?? null,
    },
    planPriceCents: planPriceCents as number,
    simPriceCents: simPriceCents as number,
    deliveryFeeCents: deliveryFeeCents as number,
    discountPercent: discountPercent as number,
    totalCents: totalCents as number,
  }
}

/** Saves the plan and SIM choice and returns the server's price quote. */
export async function saveSignupDraft(
  selection: Pick<PackageSelection, 'planId' | 'simOption' | 'iccid'>,
): Promise<SignupDraftQuote> {
  const body = {
    planId: selection.planId,
    sim: {
      type: selection.simOption,
      iccid: selection.simOption === 'has-sim' ? (selection.iccid ?? null) : null,
      deliveryAddress: null,
    },
  }
  const { data } = await withSignupSession((headers) =>
    publicApiClient.put<unknown>('/public/signup-sessions/current/draft', body, { headers }),
  )
  const quote = parseDraftQuote(data)
  if (!quote) throw new Error('Unexpected draft response')
  return quote
}

export function toDetailsPayload(values: PreLoginDetailsValues) {
  const street = parseStreetAddress(values.streetAddress)
  if (!street) throw new Error('Street address must include a street number')
  return {
    title: values.title,
    firstname: values.firstname,
    lastname: values.lastname,
    idType: values.idType,
    idNumber: values.idNumber,
    billEmail: values.billEmail,
    address: {
      streetNo: street.streetNo,
      streetName: street.streetName,
      suburb: values.suburb,
      city: values.city,
      stateOrProvince: values.stateOrProvince,
      postCode: values.postCode,
      country: values.country,
    },
  }
}

export async function saveSignupDetails(values: PreLoginDetailsValues): Promise<void> {
  const body = toDetailsPayload(values)
  await withSignupSession((headers) =>
    publicApiClient.put('/public/signup-sessions/current/details', body, { headers }),
  )
}

export type UploadedDocumentFlags = { id: boolean; poa: boolean }

/**
 * Which RICA documents the server already holds for this guest session, so the documents page
 * can show them after a reload. Best effort and read-only: with no session (or any failure) it
 * returns null rather than creating a session, which would trigger a security check on page load.
 */
export async function fetchUploadedDocuments(): Promise<UploadedDocumentFlags | null> {
  const token = getStoredSignupSession()
  if (!token) return null
  try {
    const { data } = await publicApiClient.get<unknown>('/public/signup-sessions/current', {
      headers: { [SIGNUP_SESSION_HEADER]: token },
    })
    const documents = (data as { documents?: Record<string, unknown> } | null)?.documents
    if (!documents) return null
    return { id: documents.id === true, poa: documents.poa === true }
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.status === 401) clearSignupSession()
    return null
  }
}

/** Deletes the guest session on the server (POPIA) and forgets it locally. Never throws. */
export async function discardSignupSession(): Promise<void> {
  try {
    await withSignupSession((headers) => publicApiClient.delete('/public/signup-sessions/current', { headers }))
  } catch {
    // Already gone, or unreachable: the server expires it on its own.
  } finally {
    clearSignupSession()
  }
}

/** A customer-facing reason a signup call failed. */
export function describeSignupError(err: unknown): string {
  if (err instanceof TurnstileError) {
    return "We couldn't complete the security check. Please refresh the page and try again."
  }
  if (axios.isAxiosError(err)) {
    if (!err.response) return "We couldn't reach our servers. Please check your connection and try again."
    if (err.response.status === 400 || err.response.status === 422) {
      return "We couldn't accept some of your details. Please check them and try again."
    }
    if (err.response.status === 429) return 'Too many attempts. Please wait a few minutes and try again.'
  }
  return 'Something went wrong while saving your details. Please try again.'
}
