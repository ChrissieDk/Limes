import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearPackageSelection,
  getPackageSelection,
  savePackageSelection,
  simProductIdFor,
} from './packageSelectionStore'
import { PRODUCT_IDS } from '../pages/usePackageSelection'

describe('packageSelectionStore', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    sessionStorage.clear()
    clearPackageSelection()
  })

  it('round-trips a selection through sessionStorage', () => {
    savePackageSelection({ planId: 'limes130', simOption: 'has-sim', iccid: '8927078220008762165' })
    expect(getPackageSelection()).toEqual({ planId: 'limes130', simOption: 'has-sim', iccid: '8927078220008762165' })
    expect(JSON.parse(sessionStorage.getItem('limes_package_selection') ?? '{}').planId).toBe('limes130')
  })

  it('ignores corrupt or invalid stored data', () => {
    sessionStorage.setItem('limes_package_selection', '{not json')
    expect(getPackageSelection()).toBeNull()
    sessionStorage.setItem('limes_package_selection', JSON.stringify({ planId: 'x', simOption: 'bogus' }))
    expect(getPackageSelection()).toBeNull()
  })

  it('keeps working in memory when storage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    savePackageSelection({ planId: 'limes35', simOption: 'esim' })
    expect(getPackageSelection()).toEqual({ planId: 'limes35', simOption: 'esim' })
  })

  it('persists the inCart flag', () => {
    savePackageSelection({ planId: 'limes35', simOption: 'esim', inCart: true })
    expect(getPackageSelection()?.inCart).toBe(true)
  })

  it('clears the selection', () => {
    savePackageSelection({ planId: 'limes35', simOption: 'esim' })
    clearPackageSelection()
    expect(getPackageSelection()).toBeNull()
  })

  it('maps the SIM option to the existing contract product IDs', () => {
    expect(simProductIdFor('has-sim')).toBe(PRODUCT_IDS.CONTRACT_SA)
    expect(simProductIdFor('physical')).toBe(PRODUCT_IDS.CONTRACT_SOA)
  })
})

describe('simProductIdFor', () => {
  it('maps a SIM in hand to the contract SIM-in-hand package', () => {
    expect(simProductIdFor('has-sim')).toBe('7027225P')
  })

  it('maps a delivered SIM to the contract SIM-on-order package', () => {
    expect(simProductIdFor('physical')).toBe('7023225P')
  })
})
