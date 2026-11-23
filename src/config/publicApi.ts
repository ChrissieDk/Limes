import axios from 'axios'
import { API_BASE_URL } from './api'
import { API_TIMEOUT_SHORT_MS } from '../constants/api'

/**
 * Client for the unauthenticated `/api/public/*` endpoints (pre-login signup).
 *
 * Deliberately separate from `apiClient`: no Firebase token, and no request/response
 * logging, because bodies carry ICCIDs and ID numbers that must stay out of Sentry.
 * Guest calls authenticate with the `X-Signup-Session` header (see `signupSession`).
 */
export const publicApiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_SHORT_MS,
  headers: {
    'Content-Type': 'application/json',
  },
})

export const SIGNUP_SESSION_HEADER = 'X-Signup-Session'
