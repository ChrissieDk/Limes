/** Matches the public upload API's cap. */
export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024
export const ALLOWED_DOCUMENT_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const

export type DocumentValidation = { ok: true } | { ok: false; message: string }

export function validateDocumentFile(file: Pick<File, 'type' | 'size'>): DocumentValidation {
  if (!(ALLOWED_DOCUMENT_TYPES as readonly string[]).includes(file.type)) {
    return { ok: false, message: 'Unsupported file type. Please upload a PDF, JPG or PNG.' }
  }
  if (file.size > MAX_DOCUMENT_BYTES) {
    return { ok: false, message: 'This file is too large. The maximum size is 5MB.' }
  }
  if (file.size === 0) {
    return { ok: false, message: 'This file is empty. Please choose another one.' }
  }
  return { ok: true }
}
