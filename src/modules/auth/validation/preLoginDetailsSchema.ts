import { z } from 'zod'
import { isValidSouthAfricanId } from './idValidation'
import {
  createCustomerStep1Schema,
  createCustomerStep2Schema,
} from './createCustomerSchemas'

export const TITLE_OPTIONS = ['Mr', 'Ms', 'Mrs', 'Dr'] as const
export const ID_TYPE_OPTIONS = [
  { value: 'ID', label: 'South African ID' },
  { value: 'PASSPORT', label: 'Passport' },
] as const
export const PROVINCE_OPTIONS = [
  'Eastern Cape',
  'Free State',
  'Gauteng',
  'KwaZulu-Natal',
  'Limpopo',
  'Mpumalanga',
  'North West',
  'Northern Cape',
  'Western Cape',
] as const
export const COUNTRY_OPTIONS = ['South Africa'] as const

const STREET_ADDRESS_PATTERN = /^\s*(\d+[A-Za-z]?(?:[/-]\d+)?)\s+(\S.*?)\s*$/

/** The design has one "Street name" field, but the backend needs the number separately. */
export function parseStreetAddress(value: string): { streetNo: string; streetName: string } | null {
  const match = STREET_ADDRESS_PATTERN.exec(value)
  return match ? { streetNo: match[1], streetName: match[2] } : null
}

const required = z.string().min(1, 'Required')

export const preLoginDetailsSchema = z
  .object({
    title: required.pipe(createCustomerStep1Schema.shape.title),
    firstname: createCustomerStep1Schema.shape.firstname,
    lastname: createCustomerStep1Schema.shape.lastname,
    idType: required.pipe(createCustomerStep1Schema.shape.idType),
    idNumber: createCustomerStep1Schema.shape.idNumber,
    billEmail: createCustomerStep1Schema.shape.billEmail,
    streetAddress: required
      .max(120, 'Max 120 characters')
      .refine((v) => parseStreetAddress(v) !== null, 'Include your street number, e.g. 12 Church Street'),
    suburb: required.max(100, 'Max 100 characters'),
    city: createCustomerStep2Schema.shape.city,
    stateOrProvince: createCustomerStep2Schema.shape.stateOrProvince,
    postCode: createCustomerStep2Schema.shape.postCode,
    country: createCustomerStep2Schema.shape.country,
  })
  .superRefine((data, ctx) => {
    if (data.idType === 'ID' && !isValidSouthAfricanId(data.idNumber)) {
      ctx.addIssue({ code: 'custom', message: 'Invalid ID format', path: ['idNumber'] })
    }
    if (data.idType === 'PASSPORT' && !/^[A-Za-z0-9]{9,12}$/.test(data.idNumber)) {
      ctx.addIssue({ code: 'custom', message: 'Invalid passport number', path: ['idNumber'] })
    }
  })

/** Raw form values (selects start empty). */
export type PreLoginDetailsInput = z.input<typeof preLoginDetailsSchema>
/** Validated values. */
export type PreLoginDetailsValues = z.output<typeof preLoginDetailsSchema>
