import axios from 'axios'
import { publicApiClient, SIGNUP_SESSION_HEADER } from '../../../config/publicApi'
import { getTurnstileToken } from './turnstile'

/**
 * Guest signup session for the pre-login flow.
 *
 * `POST /public/signup-sessions` (Turnstile-checked) returns a token that the other
 * public endpoints expect in `X-Signup-Session`. The server slides expiry by 2h after
 * activity (24h max), so the stored `expiresAt` is only a hint: a rejected token is
 * dropped and re-created once by `withSignupSession`.
 */

const STORAGE_KEY = 'limes_signup_session'
/** Treat the session as expired slightly early so a request never races the deadline. */
const EXPIRY_MARGIN_MS = 60_000

interface StoredSession {
  token: string
  expiresAt: number
}

/** Used when sessionStorage rejects reads/writes. */
let memorySession: StoredSession | null = null
let inflight: Promise<string> | null = null

function readStored(): StoredSession | null {
  let raw: string | null = null
  try {
    raw = sessionStorage.getItem(STORAGE_KEY)
  } catch {
    return memorySession
  }
  if (!raw) return memorySession
  try {
    const data: unknown = JSON.parse(raw)
    if (typeof data !== 'object' || data === null) return null
    const { token, expiresAt } = data as Record<string, unknown>
    if (typeof token !== 'string' || !token || typeof expiresAt !== 'number') return null
    return { token, expiresAt }
  } catch {
    return null
  }
}

function writeStored(session: StoredSession): void {
  memorySession = session
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session))
  } catch {
    // memory copy stays authoritative
  }
}

export function clearSignupSession(): void {
  memorySession = null
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}

async function createSession(): Promise<string> {
  const turnstileToken = await getTurnstileToken()
  const { data } = await publicApiClient.post<unknown>('/public/signup-sessions', { turnstileToken })

  const { sessionToken, expiresAt } = (data ?? {}) as Record<string, unknown>
  const expiresAtMs = typeof expiresAt === 'string' ? Date.parse(expiresAt) : NaN
  if (typeof sessionToken !== 'string' || !sessionToken || Number.isNaN(expiresAtMs)) {
    throw new Error('Unexpected signup session response')
  }

  writeStored({ token: sessionToken, expiresAt: expiresAtMs })
  return sessionToken
}

/** The current session token if there is a valid one. Unlike `ensureSignupSession` it never creates one. */
export function getStoredSignupSession(): string | null {
  const stored = readStored()
  return stored && stored.expiresAt - EXPIRY_MARGIN_MS > Date.now() ? stored.token : null
}

export function ensureSignupSession(): Promise<string> {
  const token = getStoredSignupSession()
  if (token) return Promise.resolve(token)

  inflight ??= createSession().finally(() => {
    inflight = null
  })
  return inflight
}

/** The server no longer recognises this session (expired, or already claimed). Local state is cleared. */
export class SignupSessionLostError extends Error {
  constructor() {
    super('Signup session lost')
    this.name = 'SignupSessionLostError'
  }
}

/** Shown when a guest must start the details again because the session is gone. */
export const SIGNUP_SESSION_LOST_MESSAGE = 'Your session has expired. Please re-enter your details to continue.'

export function isSignupSessionLost(err: unknown): err is SignupSessionLostError {
  return err instanceof SignupSessionLostError
}

/** `401 SESSION_REQUIRED` (unknown or missing token) or `410 SESSION_EXPIRED` from the server. */
export function isSessionRejectedResponse(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false
  const status = err.response?.status
  const error = (err.response?.data as { error?: unknown } | undefined)?.error
  return (status === 401 && error === 'SESSION_REQUIRED') || (status === 410 && error === 'SESSION_EXPIRED')
}

/**
 * Runs a public request with the current session header, creating a session first when none
 * exists. When the server rejects the session the local copy is cleared and `SignupSessionLostError`
 * is thrown, unless `recreate` is set: the details submit uses that, because it re-sends everything.
 */
export async function withSignupSession<T>(
  request: (headers: Record<string, string>) => Promise<T>,
  options: { recreate?: boolean } = {},
): Promise<T> {
  const headersFor = (token: string) => ({ [SIGNUP_SESSION_HEADER]: token })

  try {
    return await request(headersFor(await ensureSignupSession()))
  } catch (err) {
    if (!isSessionRejectedResponse(err)) throw err
    clearSignupSession()
    if (!options.recreate) throw new SignupSessionLostError()
    return request(headersFor(await ensureSignupSession()))
  }
}
