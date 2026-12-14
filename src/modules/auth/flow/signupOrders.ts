import { z } from 'zod'
import { apiClient } from '../../../config/api'
import type { SignupAddress } from './signupApi'
import { saveSignupOrder, type SignupOrder } from './signupOrderStore'
import { customPlanRequest } from './customPlanStore'

/** The order body shared by `POST /api/signup/claim` and `POST /api/signup/orders`. */
const orderResponseSchema = z.object({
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

const paymentInitSchema = z.object({
  success: z.literal(true),
  data: z.object({
    authorization_url: z.string().min(1),
    access_code: z.string().min(1),
    // Paystack's init payload can omit the reference. The popup callback supplies it.
    reference: z.string().min(1).nullish(),
  }),
})

/**
 * Reads a server order body. The ICCID of a SIM in hand is passed in, because the server doesn't return it.
 * `null` when the body doesn't have the expected shape.
 */
export function toSignupOrder(data: unknown, iccid?: string): SignupOrder | null {
  const parsed = orderResponseSchema.safeParse(data)
  if (!parsed.success) return null
  const response = parsed.data
  const simIccid = response.sim.type === 'has-sim' ? iccid : undefined
  return {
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
    ...(simIccid ? { iccid: simIccid } : {}),
  }
}

export interface DirectOrderInput {
  planId: string
  simOption: 'physical' | 'has-sim'
  iccid?: string
  /** Required for a physical SIM. */
  deliveryAddress?: SignupAddress
}

/**
 * Places a server-priced order for a signed-in customer who already has RICA and an account
 * (`POST /api/signup/orders`), without the guest steps. The order is kept for this tab.
 */
export async function placeDirectSignupOrder(input: DirectOrderInput): Promise<SignupOrder> {
  const { data } = await apiClient.post<unknown>('/signup/orders', {
    planId: input.planId,
    ...customPlanRequest(input.planId),
    sim: {
      type: input.simOption,
      iccid: input.simOption === 'has-sim' ? (input.iccid ?? null) : null,
      deliveryAddress: input.simOption === 'physical' ? (input.deliveryAddress ?? null) : null,
    },
  })
  const order = toSignupOrder(data, input.iccid)
  if (!order) throw new Error('Unexpected order response')
  saveSignupOrder(order)
  return order
}

/**
 * Starts Paystack for an order's server-side total (`POST /api/signup/orders/{orderId}/payment`) and
 * returns what the popup needs.
 */
export async function startSignupOrderPayment(orderId: string): Promise<{ accessCode: string; reference: string | null }> {
  const { data } = await apiClient.post<unknown>(`/signup/orders/${orderId}/payment`, {})
  const parsed = paymentInitSchema.safeParse(data)
  if (!parsed.success) throw new Error('Unexpected payment response')
  return { accessCode: parsed.data.data.access_code, reference: parsed.data.data.reference ?? null }
}
