import { beforeEach, describe, expect, it, vi } from 'vitest'
import { publicApiClient } from '../../../config/publicApi'
import {
  clearSignupSession,
  ensureSignupSession,
  getStoredSignupSession,
  isSignupSessionLost,
  SignupSessionLostError,
  withSignupSession,
} from './signupSession'
import { getTurnstileToken } from './turnstile'

vi.mock('../../../config/publicApi', () => ({
  publicApiClient: { post: vi.fn() },
  SIGNUP_SESSION_HEADER: 'X-Signup-Session',
}))
vi.mock('./turnstile', () => ({ getTurnstileToken: vi.fn() }))

const post = vi.mocked(publicApiClient.post)
const turnstile = vi.mocked(getTurnstileToken)
const inTwoHours = () => new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()

function sessionRejected() {
  return Object.assign(new Error('401'), {
    isAxiosError: true,
    response: { status: 401, data: { error: 'SESSION_REQUIRED' } },
  })
}

describe('signupSession', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    clearSignupSession()
    turnstile.mockResolvedValue('turnstile-token')
  })

  it('creates a session with the Turnstile token and reuses it while valid', async () => {
    post.mockResolvedValue({ data: { sessionToken: 'abc', expiresAt: inTwoHours() } })
    expect(await ensureSignupSession()).toBe('abc')
    expect(await ensureSignupSession()).toBe('abc')
    expect(post).toHaveBeenCalledTimes(1)
    expect(post).toHaveBeenCalledWith('/public/signup-sessions', { turnstileToken: 'turnstile-token' })
  })

  it('shares one in-flight creation between concurrent callers', async () => {
    post.mockResolvedValue({ data: { sessionToken: 'abc', expiresAt: inTwoHours() } })
    await Promise.all([ensureSignupSession(), ensureSignupSession()])
    expect(post).toHaveBeenCalledTimes(1)
  })

  it('creates a new session once the stored one has expired', async () => {
    post.mockResolvedValueOnce({ data: { sessionToken: 'old', expiresAt: new Date(Date.now() + 1000).toISOString() } })
    post.mockResolvedValueOnce({ data: { sessionToken: 'new', expiresAt: inTwoHours() } })
    expect(await ensureSignupSession()).toBe('old')
    expect(await ensureSignupSession()).toBe('new')
  })

  it('rejects a malformed session response', async () => {
    post.mockResolvedValue({ data: { nope: true } })
    await expect(ensureSignupSession()).rejects.toThrow(/unexpected/i)
  })

  it('reports a rejected session as lost and clears it, without creating a new one', async () => {
    post.mockResolvedValueOnce({ data: { sessionToken: 'stale', expiresAt: inTwoHours() } })
    const request = vi.fn().mockRejectedValueOnce(sessionRejected())

    const failure = await withSignupSession(request).catch((err: unknown) => err)
    expect(isSignupSessionLost(failure)).toBe(true)
    expect(failure).toBeInstanceOf(SignupSessionLostError)
    expect(request).toHaveBeenCalledTimes(1)
    expect(getStoredSignupSession()).toBeNull()
    expect(post).toHaveBeenCalledTimes(1)
  })

  it('treats an expired session (410) the same way', async () => {
    post.mockResolvedValueOnce({ data: { sessionToken: 'old', expiresAt: inTwoHours() } })
    const expired = Object.assign(new Error('410'), {
      isAxiosError: true,
      response: { status: 410, data: { error: 'SESSION_EXPIRED' } },
    })
    const request = vi.fn().mockRejectedValueOnce(expired)

    await expect(withSignupSession(request)).rejects.toBeInstanceOf(SignupSessionLostError)
    expect(getStoredSignupSession()).toBeNull()
  })

  it('recreates the session once when the caller opts in', async () => {
    post.mockResolvedValueOnce({ data: { sessionToken: 'stale', expiresAt: inTwoHours() } })
    post.mockResolvedValueOnce({ data: { sessionToken: 'fresh', expiresAt: inTwoHours() } })
    const request = vi.fn().mockRejectedValueOnce(sessionRejected()).mockResolvedValueOnce('ok')

    await expect(withSignupSession(request, { recreate: true })).resolves.toBe('ok')
    expect(request).toHaveBeenNthCalledWith(1, { 'X-Signup-Session': 'stale' })
    expect(request).toHaveBeenNthCalledWith(2, { 'X-Signup-Session': 'fresh' })
  })

  it('does not retry other errors', async () => {
    post.mockResolvedValue({ data: { sessionToken: 'abc', expiresAt: inTwoHours() } })
    const boom = new Error('boom')
    const request = vi.fn().mockRejectedValue(boom)
    await expect(withSignupSession(request)).rejects.toBe(boom)
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('reads the stored session without ever creating one', async () => {
    expect(getStoredSignupSession()).toBeNull()
    expect(post).not.toHaveBeenCalled()

    post.mockResolvedValue({ data: { sessionToken: 'abc', expiresAt: inTwoHours() } })
    await ensureSignupSession()
    expect(getStoredSignupSession()).toBe('abc')

    clearSignupSession()
    expect(getStoredSignupSession()).toBeNull()
  })

  it('does not hand out a session that is about to expire', async () => {
    post.mockResolvedValue({ data: { sessionToken: 'old', expiresAt: new Date(Date.now() + 1000).toISOString() } })
    await ensureSignupSession()
    expect(getStoredSignupSession()).toBeNull()
  })
})
