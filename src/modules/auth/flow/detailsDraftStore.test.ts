import { beforeEach, describe, expect, it } from 'vitest'
import { clearDetailsDraft, getDetailsDraft, saveDetailsDraft } from './detailsDraftStore'

describe('detailsDraftStore', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearDetailsDraft()
  })

  it('round-trips fields but never writes the ID number to storage', () => {
    saveDetailsDraft({ firstname: 'John', idNumber: '8001015009087', city: 'Cape Town' })
    expect(getDetailsDraft()).toEqual({ firstname: 'John', idNumber: '8001015009087', city: 'Cape Town' })
    const stored = sessionStorage.getItem('limes_details_draft') ?? ''
    expect(stored).toContain('John')
    expect(stored).not.toContain('8001015009087')
    expect(stored).not.toContain('idNumber')
  })

  it('returns an empty draft for corrupt storage', () => {
    sessionStorage.setItem('limes_details_draft', '{oops')
    expect(getDetailsDraft()).toEqual({})
  })

  it('clears everything', () => {
    saveDetailsDraft({ firstname: 'John', idNumber: '123' })
    clearDetailsDraft()
    expect(getDetailsDraft()).toEqual({})
  })
})
