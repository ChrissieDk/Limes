/**
 * STUB: pre-login RICA document upload.
 *
 * The real `/rica/upload/id` and `/rica/upload/poa` endpoints need an authenticated user,
 * and no unauthenticated version exists yet. This validates the file with the same rules the
 * real flow will use and resolves locally; nothing leaves the browser.
 *
 * Test hook: a file whose name contains "fail" is rejected like a server error.
 */
import { validateDocumentFile } from '../documentValidation'

export type RicaDocumentKind = 'poa' | 'id'

export type RicaUploadOutcome = { ok: true } | { ok: false; message: string }

const STUB_DELAY_MS = 800

export async function uploadRicaDocumentPublic(_kind: RicaDocumentKind, file: File): Promise<RicaUploadOutcome> {
  const validation = validateDocumentFile(file)
  if (!validation.ok) return validation

  await new Promise((resolve) => setTimeout(resolve, STUB_DELAY_MS))

  if (/fail/i.test(file.name)) {
    return { ok: false, message: 'We couldn’t upload this file. Please try again.' }
  }
  return { ok: true }
}
