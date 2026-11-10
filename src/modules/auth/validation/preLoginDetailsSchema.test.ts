import { describe, expect, it } from 'vitest'
import {
  parseStreetAddress,
  preLoginDetailsSchema,
  toCustomerFormValues,
  type PreLoginDetailsValues,
} from './preLoginDetailsSchema'
import { createCustomerFormSchema } from './createCustomerSchemas'

const valid: PreLoginDetailsValues = {
  title: 'Mr',
  firstname: 'John',
  lastname: 'Doe',
  idType: 'PASSPORT',
  idNumber: 'A12345678',
  billEmail: 'john@example.com',
  streetAddress: '12 Church Street',
  suburb: 'Durbanville',
  city: 'Cape Town',
  stateOrProvince: 'Western Cape',
  postCode: '7550',
  country: 'South Africa',
}

describe('parseStreetAddress', () => {
  it('splits number and name', () => {
    expect(parseStreetAddress('12 Church Street')).toEqual({ streetNo: '12', streetName: 'Church Street' })
    expect(parseStreetAddress(' 4A Main Rd ')).toEqual({ streetNo: '4A', streetName: 'Main Rd' })
    expect(parseStreetAddress('10/2 Long Street')).toEqual({ streetNo: '10/2', streetName: 'Long Street' })
  })

  it('rejects addresses without a leading street number', () => {
    expect(parseStreetAddress('Church Street')).toBeNull()
    expect(parseStreetAddress('12')).toBeNull()
  })
})

describe('preLoginDetailsSchema', () => {
  it('accepts valid details', () => {
    expect(preLoginDetailsSchema.safeParse(valid).success).toBe(true)
  })

  it('requires selects to be chosen', () => {
    const result = preLoginDetailsSchema.safeParse({ ...valid, title: '', idType: '', stateOrProvince: '' })
    expect(result.success).toBe(false)
  })

  it('rejects an invalid SA ID and a bad passport', () => {
    expect(preLoginDetailsSchema.safeParse({ ...valid, idType: 'ID', idNumber: '123' }).success).toBe(false)
    expect(preLoginDetailsSchema.safeParse({ ...valid, idNumber: '!!' }).success).toBe(false)
  })

  it('rejects a street without a number', () => {
    expect(preLoginDetailsSchema.safeParse({ ...valid, streetAddress: 'Church Street' }).success).toBe(false)
  })
})

describe('toCustomerFormValues', () => {
  it('produces values the existing full CRM form schema accepts', () => {
    const full = toCustomerFormValues(valid, '0821234567')
    expect(createCustomerFormSchema.safeParse(full).success).toBe(true)
    expect(full).toMatchObject({
      streetNo: '12',
      streetName: 'Church Street',
      custStreetNo: '12',
      custFirstname: 'John',
      billLanguage: 'en-gb',
    })
  })
})
