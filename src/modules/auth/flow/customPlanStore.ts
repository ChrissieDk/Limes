import { describeUnits, unitsForRands } from '../utils/planBuilderInput'
import type { ServiceType } from '../../payment/config/ratingTable'
import type { PublicPlan, PublicPlanItem } from '../../catalog/services/publicPlans'

/**
 * The "Build your own plan" allocation, in whole rands per service.
 *
 * Kept in sessionStorage so the built plan survives the configure → cart → details → documents →
 * checkout steps, just like a fixed plan's id does. Values are untrusted on read and re-validated.
 */
export interface CustomPlanAllocation {
  airtime: number
  data: number
  sms: number
  voice: number
  whatsapp: number
}

export const CUSTOM_PLAN_ID = 'custom'
export const CUSTOM_PLAN_BUILDER_PATH = '/subscriptions#build'
export const MAX_ALLOCATION_RANDS = 1000

const STORAGE_KEY = 'limes_custom_plan'
const KEYS = ['airtime', 'data', 'sms', 'voice', 'whatsapp'] as const

const SERVICES: {
  key: keyof CustomPlanAllocation
  service: ServiceType
  label: string
  definitionCode: PublicPlanItem['definitionCode']
}[] = [
  { key: 'airtime', service: 'AIRTIME', label: 'Airtime', definitionCode: 'GPA_CREDIT' },
  { key: 'data', service: 'DATA', label: 'Mobile data', definitionCode: 'DATA' },
  { key: 'voice', service: 'VOICE', label: 'Voice', definitionCode: 'VOICE' },
  { key: 'sms', service: 'SMS', label: 'SMS', definitionCode: 'SMS' },
  { key: 'whatsapp', service: 'WHATSAPP', label: 'WhatsApp', definitionCode: 'WHATSAPP' },
]

const BYTES_PER_MB = 1024 * 1024
const VALIDITY_DAYS = 30

/** What `rands` of a service buys in MVNX's units: bytes, seconds, messages, or rands of airtime. */
function itemValue(service: ServiceType, rands: number): number {
  const units = unitsForRands(service, rands)
  if (service === 'DATA' || service === 'WHATSAPP') return Math.floor(units * BYTES_PER_MB)
  if (service === 'VOICE') return Math.floor(units * 60)
  if (service === 'SMS') return Math.floor(units)
  return rands
}

/**
 * The built plan's items, the same ones the server prices for it (`CustomPlanPricing`): one per service with
 * rands on it, listed at those rands. Its monthly renewal is set up with them.
 */
export function customPlanItems(allocation: CustomPlanAllocation): PublicPlanItem[] {
  return SERVICES.filter(({ key }) => allocation[key] > 0).map(({ key, service, definitionCode }) => ({
    definitionCode,
    value: itemValue(service, allocation[key]),
    validityDays: VALIDITY_DAYS,
    priceCents: allocation[key] * 100,
  }))
}

/**
 * What an order request adds for `planId`: the built plan's rands per service, which the server prices itself.
 * Nothing for a catalogue plan, or when no built plan is stored.
 */
export function customPlanRequest(planId: string): { customPlan: CustomPlanAllocation } | Record<string, never> {
  if (planId !== CUSTOM_PLAN_ID) return {}
  const allocation = getCustomPlan()
  return allocation ? { customPlan: allocation } : {}
}

let memoryValue: CustomPlanAllocation | null = null

function parse(raw: string | null): CustomPlanAllocation | null {
  if (!raw) return null
  try {
    const data: unknown = JSON.parse(raw)
    if (typeof data !== 'object' || data === null) return null
    const result = {} as CustomPlanAllocation
    for (const key of KEYS) {
      const value = (data as Record<string, unknown>)[key]
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > MAX_ALLOCATION_RANDS) {
        return null
      }
      result[key] = value
    }
    return customPlanTotalRands(result) > 0 ? result : null
  } catch {
    return null
  }
}

export function customPlanTotalRands(allocation: CustomPlanAllocation): number {
  return KEYS.reduce((sum, key) => sum + allocation[key], 0)
}

export function getCustomPlan(): CustomPlanAllocation | null {
  try {
    return parse(sessionStorage.getItem(STORAGE_KEY)) ?? memoryValue
  } catch {
    return memoryValue
  }
}

export function saveCustomPlan(allocation: CustomPlanAllocation): void {
  memoryValue = allocation
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(allocation))
  } catch {
    // Storage unavailable: the in-memory copy still serves this session.
  }
}

export function clearCustomPlan(): void {
  memoryValue = null
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}

/** Presents a built plan in the same shape as a fixed plan, so the purchase flow treats both alike. */
export function buildCustomPlan(allocation: CustomPlanAllocation): PublicPlan {
  const features = SERVICES.filter(({ key }) => allocation[key] > 0).map(({ key, service, label }) => {
    return { label: `${label}: ${describeUnits(service, unitsForRands(service, allocation[key]))}`, duration: '30 days' }
  })
  return {
    id: CUSTOM_PLAN_ID,
    name: 'Your own plan',
    priceCents: customPlanTotalRands(allocation) * 100,
    features,
    items: customPlanItems(allocation),
  }
}
