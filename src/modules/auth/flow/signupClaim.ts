import axios from 'axios'
import { z } from 'zod'
import { apiClient } from '../../../config/api'
import { SIGNUP_SESSION_HEADER } from '../../../config/publicApi'
import { clearSignupSession, getStoredSignupSession, isSessionRejectedResponse, SignupSessionLostError } from './signupSession'
import { saveSignupOrder, type SignupOrder } from './signupOrderStore'

/** A claim the server refused, with its error code (for example `SIGNUP_INCOMPLETE`). */
export class SignupClaimError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'SignupClaimError'
    this.code = code
  }
}

const claimResponseSchema = z.object({
  orderId: z.string().min(1),
  planId: z.string().min(1),
  sim: z.object({ type: z.enum(['esim', 'physical', 'has-sim']) }),
  planPriceCents: z.number().int().nonnegative(),
  simPriceCents: z.number().int().nonnegative(),
  deliveryFeeCents: z.number().int().nonnegative(),
  discountPercent: z.number().int().min(0).max(100),
  totalCents: z.number().int().nonnegative(),
  priceChanged: z.boolean(),
  packageCode: z.string().nullish(),
  packagePriceCents: z.number().int().nonnegative().nullish(),
})

/**
 * Turns the guest session into an order on the server (`POST /api/signup/claim`). Needs the
 * signed-in Firebase token, so it runs only after registration or sign-in. Idempotent for the
 * same user: a retry returns the stored order. The local session is cleared only after the
 * order is stored, because the server deletes the session when it claims it.
 */
export async function claimSignupOrder(): Promise<SignupOrder> {
  const token = getStoredSignupSession()
  if (!token) throw new SignupSessionLostError()

  let data: unknown
  try {
    ;({ data } = await apiClient.post<unknown>('/signup/claim', null, {
      headers: { [SIGNUP_SESSION_HEADER]: token },
    }))
  } catch (err) {
    if (isSessionRejectedResponse(err)) {
      clearSignupSession()
      throw new SignupSessionLostError()
    }
    if (axios.isAxiosError(err) && err.response) {
      const body = err.response.data as { error?: unknown; message?: unknown } | undefined
      const code = typeof body?.error === 'string' ? body.error : 'UNKNOWN'
      const message = typeof body?.message === 'string' ? body.message : 'We could not create your order.'
      throw new SignupClaimError(code, message)
    }
    throw err
  }

  const parsed = claimResponseSchema.safeParse(data)
  if (!parsed.success) throw new Error('Unexpected claim response')

  const response = parsed.data
  const order: SignupOrder = {
    orderId: response.orderId,
    planId: response.planId,
    simType: response.sim.type,
    planPriceCents: response.planPriceCents,
    simPriceCents: response.simPriceCents,
    deliveryFeeCents: response.deliveryFeeCents,
    discountPercent: response.discountPercent,
    totalCents: response.totalCents,
    priceChanged: response.priceChanged,
    ...(response.packageCode ? { packageCode: response.packageCode } : {}),
    ...(response.packagePriceCents != null ? { packagePriceCents: response.packagePriceCents } : {}),
  }
  saveSignupOrder(order)
  clearSignupSession()
  return order
}
