import axios from 'axios'
import { publicApiClient, SIGNUP_SESSION_HEADER } from '../../../config/publicApi'
import {
  withSignupSession,
  clearSignupSession,
  getStoredSignupSession,
  isSessionRejectedResponse,
  SignupSessionLostError,
} from './signupSession'
import { TurnstileError } from './turnstile'
import type { PackageSelection } from './packageSelectionStore'
import { customPlanRequest } from './customPlanStore'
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

/** Address as the server stores it: the street number is split from the street name. */
export interface SignupAddress {
  streetNo: string
  streetName: string
  suburb: string
  city: string
  stateOrProvince: string
  postCode: string
  country: string
}

type AddressSource = Partial<Pick<PreLoginDetailsValues, 'streetAddress' | 'suburb' | 'city' | 'stateOrProvince' | 'postCode' | 'country'>>

/** Builds the server address from the details form, or `null` while any part is missing. */
export function signupAddressFrom(values: AddressSource): SignupAddress | null {
  const street = values.streetAddress ? parseStreetAddress(values.streetAddress) : null
  const { suburb, city, stateOrProvince, postCode, country } = values
  if (!street || !suburb || !city || !stateOrProvince || !postCode || !country) return null
  return { streetNo: street.streetNo, streetName: street.streetName, suburb, city, stateOrProvince, postCode, country }
}

/**
 * Saves the plan and SIM choice and returns the server's price quote. A physical SIM needs the
 * delivery address, because the server rejects a physical draft without one.
 */
export async function saveSignupDraft(
  selection: Pick<PackageSelection, 'planId' | 'simOption' | 'iccid'>,
  deliveryAddress: SignupAddress | null = null,
): Promise<SignupDraftQuote> {
  if (selection.simOption === 'physical' && !deliveryAddress) {
    throw new Error('A delivery address is required for a physical SIM')
  }
  const body = {
    planId: selection.planId,
    ...customPlanRequest(selection.planId),
    sim: {
      type: selection.simOption,
      iccid: selection.simOption === 'has-sim' ? (selection.iccid ?? null) : null,
      deliveryAddress: selection.simOption === 'physical' ? deliveryAddress : null,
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
  const address = signupAddressFrom(values)
  if (!address) throw new Error('Street address must include a street number')
  return {
    title: values.title,
    firstname: values.firstname,
    lastname: values.lastname,
    idType: values.idType,
    idNumber: values.idNumber,
    billEmail: values.billEmail,
    address,
  }
}

/** Re-sends the whole details form, so it also recreates a session the server has dropped. */
export async function saveSignupDetails(values: PreLoginDetailsValues): Promise<void> {
  const body = toDetailsPayload(values)
  await withSignupSession(
    (headers) => publicApiClient.put('/public/signup-sessions/current/details', body, { headers }),
    { recreate: true },
  )
}

export type UploadedDocumentFlags = { id: boolean; poa: boolean }

export interface SignupSessionState {
  detailsSaved: boolean
  documents: UploadedDocumentFlags
}

/**
 * The server's view of this guest session. Read-only: with no stored session it returns `null`
 * rather than creating one (that would trigger a security check on page load). Throws
 * `SignupSessionLostError` when the server has dropped the session, and any other error as is.
 */
export async function fetchSignupSessionState(): Promise<SignupSessionState | null> {
  const token = getStoredSignupSession()
  if (!token) return null
  try {
    const { data } = await publicApiClient.get<unknown>('/public/signup-sessions/current', {
      headers: { [SIGNUP_SESSION_HEADER]: token },
    })
    const state = data as { detailsSaved?: unknown; documents?: Record<string, unknown> } | null
    if (!state?.documents) return null
    return {
      detailsSaved: state.detailsSaved === true,
      documents: { id: state.documents.id === true, poa: state.documents.poa === true },
    }
  } catch (err) {
    if (isSessionRejectedResponse(err)) {
      clearSignupSession()
      throw new SignupSessionLostError()
    }
    throw err
  }
}

/** Which RICA documents the server holds, for the documents page. Best effort: null on any failure. */
export async function fetchUploadedDocuments(): Promise<UploadedDocumentFlags | null> {
  try {
    const state = await fetchSignupSessionState()
    return state?.documents ?? null
  } catch {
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
