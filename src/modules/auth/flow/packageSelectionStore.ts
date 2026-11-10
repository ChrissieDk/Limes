import { useCallback, useSyncExternalStore } from 'react'
import { PRODUCT_IDS } from '../pages/usePackageSelection'

export type SimOption = 'esim' | 'physical' | 'has-sim'

export type PaymentMethod = 'apple-pay' | 'snapscan' | 'eft'

export interface PackageSelection {
  planId: string
  simOption: SimOption
  /** Only set when `simOption === 'has-sim'`. */
  iccid?: string
  /** True once the customer chose "Create an account later"; drives the navbar cart icon. */
  inCart?: boolean
  /** Chosen on the checkout page. Mapping to payment channels comes with the real payment step. */
  paymentMethod?: PaymentMethod
}

const STORAGE_KEY = 'limes_package_selection'
const SIM_OPTIONS: readonly SimOption[] = ['esim', 'physical', 'has-sim']
const PAYMENT_METHODS: readonly PaymentMethod[] = ['apple-pay', 'snapscan', 'eft']

const listeners = new Set<() => void>()
let cachedRaw: string | null = null
let cachedValue: PackageSelection | null = null
/** Set when sessionStorage rejected a write, so the in-memory copy stays authoritative. */
let memoryOnly = false

function parse(raw: string | null): PackageSelection | null {
  if (!raw) return null
  try {
    const data: unknown = JSON.parse(raw)
    if (typeof data !== 'object' || data === null) return null
    const { planId, simOption, iccid, inCart, paymentMethod } = data as Record<string, unknown>
    if (typeof planId !== 'string' || !planId) return null
    if (typeof simOption !== 'string' || !SIM_OPTIONS.includes(simOption as SimOption)) return null
    return {
      planId,
      simOption: simOption as SimOption,
      ...(typeof iccid === 'string' && iccid ? { iccid } : {}),
      ...(inCart === true ? { inCart: true } : {}),
      ...(typeof paymentMethod === 'string' && PAYMENT_METHODS.includes(paymentMethod as PaymentMethod)
        ? { paymentMethod: paymentMethod as PaymentMethod }
        : {}),
    }
  } catch {
    return null
  }
}

function readRaw(): string | null {
  if (memoryOnly) return cachedRaw
  try {
    return sessionStorage.getItem(STORAGE_KEY)
  } catch {
    return cachedRaw
  }
}

export function getPackageSelection(): PackageSelection | null {
  const raw = readRaw()
  if (raw !== cachedRaw) {
    cachedRaw = raw
    cachedValue = parse(raw)
  }
  return cachedValue
}

function notify() {
  listeners.forEach((listener) => listener())
}

export function savePackageSelection(selection: PackageSelection): void {
  const raw = JSON.stringify(selection)
  cachedRaw = raw
  cachedValue = selection
  try {
    sessionStorage.setItem(STORAGE_KEY, raw)
    memoryOnly = false
  } catch {
    memoryOnly = true
    // Storage unavailable (private window etc.): the in-memory copy still serves this session.
  }
  notify()
}

export function clearPackageSelection(): void {
  cachedRaw = null
  cachedValue = null
  memoryOnly = false
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
  notify()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function usePackageSelectionStore() {
  const selection = useSyncExternalStore(subscribe, getPackageSelection, () => null)
  return {
    selection,
    save: useCallback(savePackageSelection, []),
    clear: useCallback(clearPackageSelection, []),
  }
}

/** SIM product the existing checkout expects: SA = SIM in hand, SOA = SIM delivered. */
export function simProductIdFor(option: SimOption): string {
  return option === 'has-sim' ? PRODUCT_IDS.CONTRACT_SA : PRODUCT_IDS.CONTRACT_SOA
}
