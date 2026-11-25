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

function isSessionRejected(err: unknown): boolean {
  if (!axios.isAxiosError(err) || err.response?.status !== 401) return false
  return (err.response.data as { error?: unknown } | undefined)?.error === 'SESSION_REQUIRED'
}

/**
 * Runs a public request with the current session header, creating a session first when
 * needed and retrying once with a fresh one if the server no longer recognises ours.
 */
export async function withSignupSession<T>(
  request: (headers: Record<string, string>) => Promise<T>,
): Promise<T> {
  const headersFor = (token: string) => ({ [SIGNUP_SESSION_HEADER]: token })

  try {
    return await request(headersFor(await ensureSignupSession()))
  } catch (err) {
    if (!isSessionRejected(err)) throw err
    clearSignupSession()
    return request(headersFor(await ensureSignupSession()))
  }
}
