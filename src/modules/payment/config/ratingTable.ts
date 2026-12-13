/**
 * Rating Table Configuration
 * 
 * Dynamic service rates. Rates include VAT.
 * Data, voice, and SMS are flat out-of-bundle sell rates.
 * WhatsApp stays on its own per-MB curve. Airtime is a flat rate per Rand.
 * "Build your own plan" prices data, voice and SMS on the monthly bundle brackets below instead.
 */

export type ServiceType = 'AIRTIME' | 'VOICE' | 'DATA' | 'SMS' | 'WHATSAPP' | 'MMS'
export type PackageType = 'contract' | 'prepaid'
export type RatingType = 'local' | 'international'

/**
 * Tiered pricing bracket
 * When you reach a tier, ALL usage is priced at that tier's rate (not just the excess)
 */
export interface PricingBracket {
  fromUnits: number      // Starting unit (inclusive)
  toUnits: number | null // Ending unit (exclusive), null = unlimited
  pricePerUnit: number   // Rate per unit for ALL usage in this tier
  displayName: string    // Human-readable bracket name
}

/**
 * Data rate (out-of-bundle, incl VAT).
 * R0.10 per MB. R10 buys 100MB.
 */
export const dataBrackets: PricingBracket[] = [
  { fromUnits: 0, toUnits: null, pricePerUnit: 0.10, displayName: 'All usage' },
]

/**
 * WhatsApp pricing tiers (progressive/incremental pricing per MB)
 * Like tax brackets: each tier applies only to the units within that tier's range.
 * Progressive pricing ensures smooth, gradual price increases without cliff effects.
 * 
 * Target prices: 500MB=R30, 1GB=R39, 2GB=R79
 */
export const whatsappBrackets: PricingBracket[] = [
  { fromUnits: 0, toUnits: 501, pricePerUnit: 0.060, displayName: '0-500MB' },        // R30 total
  { fromUnits: 501, toUnits: 1025, pricePerUnit: 0.0172, displayName: '500MB-1GB' },  // +R9 = R39 total
  { fromUnits: 1025, toUnits: 2049, pricePerUnit: 0.0391, displayName: '1-2GB' },     // +R40 = R79 total
  { fromUnits: 2049, toUnits: null, pricePerUnit: 0.0391, displayName: '2GB+' },
]

/**
 * Voice rate (off-net out-of-bundle, incl VAT).
 * One rate covers any network because a top-up cannot tell on-net from off-net.
 * R0.59 per minute. R1 buys about 1.7 minutes. Converted to seconds in the pricing utility.
 */
export const voiceBrackets: PricingBracket[] = [
  { fromUnits: 0, toUnits: null, pricePerUnit: 0.59, displayName: 'All usage' },
]

/**
 * SMS rate (out-of-bundle, incl VAT).
 * R0.25 per message.
 */
export const smsBrackets: PricingBracket[] = [
  { fromUnits: 0, toUnits: null, pricePerUnit: 0.25, displayName: 'All usage' },
]

/**
 * Airtime pricing (flat rate per Rand)
 * R0.90 cost per R1 airtime means R1 payment buys R1.11 airtime
 */
export const airtimeBrackets: PricingBracket[] = [
  { fromUnits: 0, toUnits: null, pricePerUnit: 0.90, displayName: 'All usage' },
]

/** A bundle size (MB, minutes or messages) and its retail price in rands, incl VAT. */
export interface BundlePricePoint {
  units: number
  priceRands: number
}

/**
 * Incremental brackets that charge each listed bundle size exactly its listed price. Sizes between two
 * bundles are priced on the straight line between them, and sizes past the last bundle at `beyondPerUnit`.
 * `points` must be sorted by size.
 */
export function bracketsFromBundlePrices(points: BundlePricePoint[], beyondPerUnit: number): PricingBracket[] {
  const brackets: PricingBracket[] = []
  let previous: BundlePricePoint = { units: 0, priceRands: 0 }
  for (const point of points) {
    brackets.push({
      fromUnits: previous.units,
      toUnits: point.units,
      pricePerUnit: (point.priceRands - previous.priceRands) / (point.units - previous.units),
      displayName: `${previous.units}-${point.units}`,
    })
    previous = point
  }
  brackets.push({ fromUnits: previous.units, toUnits: null, pricePerUnit: beyondPerUnit, displayName: `${previous.units}+` })
  return brackets
}

/** Monthly data bundles from the pricing sheet (DAT-029 to DAT-041), sizes in MB. */
export const monthlyDataBundlePrices: BundlePricePoint[] = [
  { units: 100, priceRands: 16 },
  { units: 250, priceRands: 27 },
  { units: 500, priceRands: 38 },
  { units: 768, priceRands: 47 },
  { units: 1024, priceRands: 49 },
  { units: 1536, priceRands: 69 },
  { units: 2048, priceRands: 85 },
  { units: 3072, priceRands: 125 },
  { units: 4096, priceRands: 159 },
  { units: 5120, priceRands: 199 },
  { units: 6144, priceRands: 235 },
  { units: 8192, priceRands: 279 },
  { units: 10240, priceRands: 329 },
]

/** Monthly any-net voice bundles from the pricing sheet (VCE-033 to VCE-047), in minutes. */
export const monthlyVoiceBundlePrices: BundlePricePoint[] = [
  { units: 25, priceRands: 19 },
  { units: 50, priceRands: 36 },
  { units: 75, priceRands: 44 },
  { units: 100, priceRands: 52 },
  { units: 150, priceRands: 72 },
  { units: 200, priceRands: 95 },
  { units: 300, priceRands: 139 },
  { units: 500, priceRands: 219 },
]

/** Monthly SMS bundles from the pricing sheet (SMS-014 to SMS-018). */
export const monthlySmsBundlePrices: BundlePricePoint[] = [
  { units: 20, priceRands: 10 },
  { units: 50, priceRands: 15 },
  { units: 100, priceRands: 26 },
  { units: 200, priceRands: 38 },
  { units: 500, priceRands: 79 },
]

/** Past 10GB: the R320 step from 10GB (R329) to the on-hold 20GB bundle (R649), about 21% margin. */
export const monthlyDataBrackets = bracketsFromBundlePrices(monthlyDataBundlePrices, 320 / 10240)
/** Past 500 min: the 300 to 500 min step, R0.40 a minute. */
export const monthlyVoiceBrackets = bracketsFromBundlePrices(monthlyVoiceBundlePrices, 80 / 200)
/** Past 500 SMS: the 200 to 500 SMS step, about R0.14 a message. */
export const monthlySmsBrackets = bracketsFromBundlePrices(monthlySmsBundlePrices, 41 / 300)

/**
 * Get pricing brackets for a service type
 * 
 * @param serviceType - The service type
 * @returns Array of pricing brackets, or null if service doesn't use tiered pricing
 */
export function getPricingBrackets(serviceType: ServiceType): PricingBracket[] | null {
  switch (serviceType) {
    case 'DATA':
      return dataBrackets
    case 'WHATSAPP':
      return whatsappBrackets
    case 'VOICE':
      return voiceBrackets
    case 'SMS':
      return smsBrackets
    case 'AIRTIME':
      return airtimeBrackets
    case 'MMS':
      return null // Not available
    default:
      return null
  }
}
