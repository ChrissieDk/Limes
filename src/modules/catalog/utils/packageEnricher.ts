/**
 * Package Enrichment Utilities
 * 
 * Enriches API product data with actual benefits and pricing from the combo packages mapping.
 */

import type { CatalogProduct } from '../../../types'
import { COMBO_PACKAGES_MAP, type ComboPackageDetails } from '../config/comboPackagesMapping'

export interface EnrichedComboPackage extends CatalogProduct {
  // Enriched fields from mapping
  isEnriched: boolean
  actualPrice: number // The real price in Rands
  actualPriceCents: number // The real price in cents
  comboDetails?: ComboPackageDetails
}

/**
 * Enriches a single package with combo package details
 */
export function enrichComboPackage(product: CatalogProduct): EnrichedComboPackage {
  const comboDetails = COMBO_PACKAGES_MAP[product.id]
  
  if (!comboDetails) {
    // Return original product if no mapping exists
    return {
      ...product,
      description: product.description || 'Mobile Subscription', // Ensure description is never undefined
      isEnriched: false,
      actualPrice: product.price,
      actualPriceCents: product.price * 100
    }
  }
  
  // Enrich with mapping data
  return {
    ...product,
    isEnriched: true,
    name: comboDetails.name,
    description: comboDetails.displayDescription,
    actualPrice: comboDetails.monthlyCostRands,
    actualPriceCents: comboDetails.monthlyCostCents,
    comboDetails
  }
}

/**
 * Enriches an array of packages
 */
export function enrichComboPackages(products: CatalogProduct[]): EnrichedComboPackage[] {
  return products.map(enrichComboPackage)
}
