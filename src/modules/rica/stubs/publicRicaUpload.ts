/**
 * Pre-login RICA document upload.
 *
 * `PUT /public/signup-sessions/current/documents/{id|poa}` under a guest signup session, one
 * `file` field. The server takes PDF, JPEG or PNG up to 5MB, virus-scans every file and keeps it
 * in private storage. Identity documents are never logged or written to browser storage.
 */
import axios from 'axios'
import { publicApiClient } from '../../../config/publicApi'
import { isSignupSessionLost, SIGNUP_SESSION_LOST_MESSAGE, withSignupSession } from '../../auth/flow/signupSession'
import { TurnstileError } from '../../auth/flow/turnstile'
import { MAX_DOCUMENT_BYTES, validateDocumentFile } from '../documentValidation'

export type RicaDocumentKind = 'poa' | 'id'

/** `sessionLost` means the guest session has gone, so the customer must re-enter their details. */
export type RicaUploadOutcome = { ok: true } | { ok: false; message: string; sessionLost?: true }

const MAX_MB = MAX_DOCUMENT_BYTES / (1024 * 1024)

export const RICA_UPLOAD_MESSAGES = {
  FILE_TOO_LARGE: `This file is too large. The maximum size is ${MAX_MB}MB.`,
  UNSUPPORTED_FILE_TYPE: 'Unsupported file type. Please upload a PDF, JPG or PNG.',
  FILE_INFECTED:
    'Our security scan flagged this file, so we could not accept it. Please upload a different copy of the document.',
  SCANNER_UNAVAILABLE: 'Our file security check is temporarily unavailable. Please try again in a few minutes.',
  RATE_LIMITED: 'Too many uploads in a short time. Please wait a few minutes and try again.',
  VERIFICATION: "We couldn't complete the security check. Please refresh the page and try again.",
  NETWORK: "We couldn't reach our servers. Please check your connection and try again.",
  UNKNOWN: 'We couldn’t upload this file. Please try again.',
}

function describeUploadError(err: unknown): string {
  if (err instanceof TurnstileError) return RICA_UPLOAD_MESSAGES.VERIFICATION
  if (axios.isAxiosError(err)) {
    if (!err.response) return RICA_UPLOAD_MESSAGES.NETWORK
    switch (err.response.status) {
      case 413:
        return RICA_UPLOAD_MESSAGES.FILE_TOO_LARGE
      case 415:
        return RICA_UPLOAD_MESSAGES.UNSUPPORTED_FILE_TYPE
      case 422:
        return RICA_UPLOAD_MESSAGES.FILE_INFECTED
      case 429:
        return RICA_UPLOAD_MESSAGES.RATE_LIMITED
      case 503:
        return RICA_UPLOAD_MESSAGES.SCANNER_UNAVAILABLE
    }
  }
  return RICA_UPLOAD_MESSAGES.UNKNOWN
}

export async function uploadRicaDocumentPublic(kind: RicaDocumentKind, file: File): Promise<RicaUploadOutcome> {
  // Same rules as the server, so an obviously bad file doesn't cost an upload or a scan.
  const validation = validateDocumentFile(file)
  if (!validation.ok) return validation

  const body = new FormData()
  body.append('file', file)

  try {
    await withSignupSession((headers) =>
      publicApiClient.put(`/public/signup-sessions/current/documents/${kind}`, body, {
        headers: { ...headers, 'Content-Type': 'multipart/form-data' },
      }),
    )
    return { ok: true }
  } catch (err) {
    if (isSignupSessionLost(err)) {
      return { ok: false, sessionLost: true, message: SIGNUP_SESSION_LOST_MESSAGE }
    }
    return { ok: false, message: describeUploadError(err) }
  }
}
