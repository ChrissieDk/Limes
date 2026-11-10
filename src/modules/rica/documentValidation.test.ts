import { describe, expect, it } from 'vitest'
import { MAX_DOCUMENT_BYTES, validateDocumentFile } from './documentValidation'

describe('validateDocumentFile', () => {
  it('accepts PDF, JPG and PNG up to 10MB', () => {
    for (const type of ['application/pdf', 'image/jpeg', 'image/png']) {
      expect(validateDocumentFile({ type, size: 1024 }).ok).toBe(true)
    }
    expect(validateDocumentFile({ type: 'image/png', size: MAX_DOCUMENT_BYTES }).ok).toBe(true)
  })

  it('rejects other types, oversize and empty files', () => {
    expect(validateDocumentFile({ type: 'image/gif', size: 10 })).toMatchObject({ ok: false })
    expect(validateDocumentFile({ type: 'application/pdf', size: MAX_DOCUMENT_BYTES + 1 })).toMatchObject({ ok: false })
    expect(validateDocumentFile({ type: 'application/pdf', size: 0 })).toMatchObject({ ok: false })
  })
})
