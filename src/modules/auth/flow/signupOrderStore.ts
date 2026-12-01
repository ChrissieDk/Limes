import { z } from 'zod'

/** The order the server created when the guest's signup was claimed. Kept until payment is confirmed. */
export interface SignupOrder {
  orderId: string
  planId: string
  simType: 'esim' | 'physical' | 'has-sim'
  planPriceCents: number
  simPriceCents: number
  deliveryFeeCents: number
  discountPercent: number
  totalCents: number
  priceChanged: boolean
  packageCode?: string
  packagePriceCents?: number
  /** The SIM already in hand, kept from the selection because the claim response doesn't return it. */
  iccid?: string
  /** Set once the subscriber exists, so a retry or reload never creates a second line. */
  subscriberMsisdn?: string
}

const STORAGE_KEY = 'limes_signup_order'

const storedOrderSchema = z.object({
  orderId: z.string().min(1),
  planId: z.string().min(1),
  simType: z.enum(['esim', 'physical', 'has-sim']),
  planPriceCents: z.number().int().nonnegative(),
  simPriceCents: z.number().int().nonnegative(),
  deliveryFeeCents: z.number().int().nonnegative(),
  discountPercent: z.number().int().min(0).max(100),
  totalCents: z.number().int().nonnegative(),
  priceChanged: z.boolean(),
  packageCode: z.string().optional(),
  packagePriceCents: z.number().int().nonnegative().optional(),
  iccid: z.string().regex(/^\d{19,20}$/).optional(),
  subscriberMsisdn: z.string().min(1).optional(),
})

/** Used when sessionStorage rejects reads/writes. */
let memoryOrder: SignupOrder | null = null

export function getSignupOrder(): SignupOrder | null {
  let raw: string | null = null
  try {
    raw = sessionStorage.getItem(STORAGE_KEY)
  } catch {
    return memoryOrder
  }
  if (!raw) return memoryOrder
  try {
    const parsed = storedOrderSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export function saveSignupOrder(order: SignupOrder): void {
  memoryOrder = order
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(order))
  } catch {
    // memory copy stays authoritative
  }
}

export function clearSignupOrder(): void {
  memoryOrder = null
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}
