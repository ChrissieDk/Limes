import type { PreLoginDetailsInput } from '../validation/preLoginDetailsSchema'

/**
 * Draft of the pre-login "your details" form.
 *
 * Everything except the ID number is kept in sessionStorage so the form survives a refresh and
 * the register/verify/login steps. The ID number is PII and is held in memory only: it is never
 * written to browser storage, so a reload means the customer re-enters it.
 */
export type DetailsDraft = Partial<PreLoginDetailsInput>

const STORAGE_KEY = 'limes_details_draft'
const DRAFT_KEYS = [
  'title',
  'firstname',
  'lastname',
  'idType',
  'billEmail',
  'streetAddress',
  'suburb',
  'city',
  'stateOrProvince',
  'postCode',
  'country',
] as const satisfies readonly (keyof PreLoginDetailsInput)[]

let memoryIdNumber: string | undefined

export function getDetailsDraft(): DetailsDraft {
  const draft: Record<string, string> = {}
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (raw) {
      const data: unknown = JSON.parse(raw)
      if (typeof data === 'object' && data !== null) {
        for (const key of DRAFT_KEYS) {
          const value = (data as Record<string, unknown>)[key]
          if (typeof value === 'string') draft[key] = value
        }
      }
    }
  } catch {
    // Storage unavailable or corrupt: start from an empty draft.
  }
  if (memoryIdNumber) draft.idNumber = memoryIdNumber
  return draft as DetailsDraft
}

export function saveDetailsDraft(values: DetailsDraft): void {
  const persisted: Record<string, string> = {}
  for (const key of DRAFT_KEYS) {
    const value = values[key]
    if (typeof value === 'string' && value) persisted[key] = value
  }
  memoryIdNumber = values.idNumber || undefined
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(persisted))
  } catch {
    // Ignore: the form simply won't survive a reload.
  }
}

export function clearDetailsDraft(): void {
  memoryIdNumber = undefined
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}
