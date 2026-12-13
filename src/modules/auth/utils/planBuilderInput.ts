import { calculateTieredCost, calculateUnitsFromTiers } from '../../payment/utils/dynamicPricing'
import {
  getPricingBrackets,
  monthlyDataBrackets,
  monthlySmsBrackets,
  monthlyVoiceBrackets,
  type PricingBracket,
  type ServiceType,
} from '../../payment/config/ratingTable'

/**
 * Rates used by "Build your own plan". Data, voice and SMS cost what the pricing sheet's monthly
 * bundles cost (1GB R49, 100 any-net min R52, 100 SMS R26); WhatsApp keeps its own tiers.
 * Dashboard top-ups and provisioning still use `getPricingBrackets`.
 */
export function builderBrackets(service: ServiceType): PricingBracket[] | null {
  switch (service) {
    case 'DATA':
      return monthlyDataBrackets
    case 'VOICE':
      return monthlyVoiceBrackets
    case 'SMS':
      return monthlySmsBrackets
    default:
      return getPricingBrackets(service)
  }
}

export const MB_PER_GB = 1024

export type DataUnit = 'MB' | 'GB'

/**
 * Largest bare number read as GB. Nobody buys 30MB, and the R1000 cap buys at most about 25GB,
 * so "2" means 2GB and "500" means 500MB without the customer having to type a unit.
 */
export const BARE_NUMBER_GB_MAX = 30

/** The unit a typed data amount is in: an explicit "mb"/"gb" wins, otherwise the number's size decides. */
export function inferDataUnit(text: string): DataUnit | null {
  const cleaned = text.trim().toLowerCase().replace(',', '.').replace(/\s+/g, '')
  const match = /^(\d+(?:\.\d+)?)(gb|g|mb|m)?$/.exec(cleaned)
  if (!match) return null
  if (match[2]) return match[2].startsWith('g') ? 'GB' : 'MB'
  return Number(match[1]) <= BARE_NUMBER_GB_MAX ? 'GB' : 'MB'
}

/**
 * Parses what a customer types into a "Build your own plan" field, in that service's units:
 * airtime → rands ("R100", "100"), data/WhatsApp → MB ("2GB", "500 mb", "1,5gb"),
 * voice → minutes ("100", "100 min"), SMS → messages ("50", "50 sms").
 *
 * A data/WhatsApp number without a unit is read via `inferDataUnit` ("2" → 2GB, "500" → 500MB).
 * Returns null for anything that isn't a non-negative number with an expected unit.
 */
export function parseServiceInput(service: ServiceType, text: string): number | null {
  const cleaned = text.trim().toLowerCase().replace(',', '.').replace(/\s+/g, '')
  const match = /^r?(\d+(?:\.\d+)?)([a-z]*)$/.exec(cleaned)
  if (!match) return null
  const value = Number(match[1])
  const unit = match[2]
  if (!Number.isFinite(value) || value < 0) return null

  switch (service) {
    case 'DATA':
    case 'WHATSAPP': {
      const resolved = inferDataUnit(text)
      if (resolved === 'GB') return value * MB_PER_GB
      if (resolved === 'MB') return value
      return null
    }
    case 'VOICE':
      return ['', 'min', 'mins', 'minutes', 'm'].includes(unit) ? value : null
    case 'SMS':
      return ['', 'sms', 'smss', 'smses'].includes(unit) ? value : null
    case 'AIRTIME':
      return ['', 'airtime'].includes(unit) ? value : null
    default:
      return null
  }
}

/** Units a rand amount buys (MB for data/WhatsApp, minutes, messages; rands for airtime). */
export function unitsForRands(service: ServiceType, rands: number): number {
  if (service === 'AIRTIME') return rands
  const tiers = builderBrackets(service)
  return tiers ? calculateUnitsFromTiers(rands, tiers) : 0
}

/** Number shown in the field: whole MB, GB to one decimal ("2", "1.5"), whole minutes/SMS. */
export function formatUnits(service: ServiceType, units: number, dataUnit: DataUnit = 'MB'): string {
  if (service === 'DATA' || service === 'WHATSAPP') {
    if (dataUnit === 'GB') return String(Math.round((units / MB_PER_GB) * 10) / 10)
    return String(Math.round(units))
  }
  return String(Math.floor(units + 1e-9))
}

/** Human-readable amount for summaries, e.g. "2 GB", "500 MB", "100 min", "50 SMS". */
export function describeUnits(service: ServiceType, units: number): string {
  if (service === 'DATA' || service === 'WHATSAPP') {
    const unit = preferredDataUnit(units)
    return `${formatUnits(service, units, unit)} ${unit}`
  }
  if (service === 'VOICE') return `${formatUnits(service, units)} min`
  if (service === 'SMS') return `${formatUnits(service, units)} SMS`
  return `R${units}`
}

/** Unit a data amount reads best in: GB from about 1GB up, otherwise MB. */
export function preferredDataUnit(units: number): DataUnit {
  return units >= MB_PER_GB * 0.95 ? 'GB' : 'MB'
}

/**
 * Whole rands the customer pays for the requested units. Rounded up so they get at least
 * what they asked for. Airtime is entered in rands already.
 */
export function randsForServiceUnits(service: ServiceType, units: number): number {
  if (service === 'AIRTIME') return Math.round(units)
  const tiers = builderBrackets(service)
  if (!tiers) return 0
  const cost = calculateTieredCost(units, tiers)
  // Drop float noise (e.g. 2048 × 0.1 = 204.80000000000001) before rounding up.
  return Math.ceil(Math.round(cost * 1000) / 1000)
}
