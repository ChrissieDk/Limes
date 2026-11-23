import { beforeEach, describe, expect, it, vi } from 'vitest'
import { checkSimPublic, isValidIccidFormat, normalizeIccid } from './publicSimCheck'
import { publicApiClient } from '../../../config/publicApi'
import { withSignupSession } from '../../auth/flow/signupSession'
import { TurnstileError } from '../../auth/flow/turnstile'

vi.mock('../../../config/publicApi', () => ({
  publicApiClient: { post: vi.fn() },
  SIGNUP_SESSION_HEADER: 'X-Signup-Session',
}))
vi.mock('../../auth/flow/signupSession', () => ({
  withSignupSession: vi.fn(),
}))

const post = vi.mocked(publicApiClient.post)
const session = vi.mocked(withSignupSession)
const ICCID = '8927078220008762165'

function httpError(status: number) {
  return Object.assign(new Error(`HTTP ${status}`), { isAxiosError: true, response: { status, data: {} } })
}

describe('checkSimPublic', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    session.mockImplementation((request) => request({ 'X-Signup-Session': 'token' }))
  })

  it('validates ICCID format (19-20 digits, spaces ignored)', () => {
    expect(isValidIccidFormat('8927078220008762165')).toBe(true)
    expect(isValidIccidFormat('8927 0782 2000 8762 1655')).toBe(true)
    expect(isValidIccidFormat('89270782200087621')).toBe(false)
    expect(isValidIccidFormat('89270782200087621abc')).toBe(false)
    expect(normalizeIccid(' 1234-5678 ')).toBe('12345678')
  })

  it('posts the normalised ICCID under the session header and maps AVAILABLE', async () => {
    post.mockResolvedValue({ data: { status: 'AVAILABLE' } })
    const outcome = await checkSimPublic('8927 0782 2000 8762 165')
    expect(post).toHaveBeenCalledWith(
      '/public/sims/availability',
      { iccid: ICCID },
      { headers: { 'X-Signup-Session': 'token' } },
    )
    expect(outcome).toMatchObject({ ok: true, status: 'AVAILABLE', record: { iccid: ICCID } })
  })

  it.each(['RESERVED', 'NOT_FOUND'] as const)('maps %s', async (status) => {
    post.mockResolvedValue({ data: { status } })
    expect(await checkSimPublic(ICCID)).toMatchObject({ ok: false, status })
  })

  it('does not call the API for malformed input', async () => {
    expect(await checkSimPublic('123')).toMatchObject({ ok: false, status: 'NOT_FOUND' })
    expect(session).not.toHaveBeenCalled()
  })

  it('treats an unknown status as an invalid response', async () => {
    post.mockResolvedValue({ data: { status: 'SOMETHING_ELSE' } })
    expect(await checkSimPublic(ICCID)).toMatchObject({ ok: false, status: 'INVALID_RESPONSE' })
  })

  it('maps HTTP failures to user-facing outcomes', async () => {
    post.mockRejectedValueOnce(httpError(400))
    expect(await checkSimPublic(ICCID)).toMatchObject({ ok: false, status: 'NOT_FOUND' })
    post.mockRejectedValueOnce(httpError(429))
    expect(await checkSimPublic(ICCID)).toMatchObject({ ok: false, status: 'UNKNOWN_ERROR', message: expect.stringMatching(/wait/i) })
    post.mockRejectedValueOnce(httpError(503))
    expect(await checkSimPublic(ICCID)).toMatchObject({ ok: false, status: 'SERVER_ERROR' })
    post.mockRejectedValueOnce(Object.assign(new Error('Network Error'), { isAxiosError: true }))
    expect(await checkSimPublic(ICCID)).toMatchObject({ ok: false, status: 'NETWORK_ERROR' })
  })

  it('reports a failed Turnstile check without throwing', async () => {
    session.mockRejectedValue(new TurnstileError('Turnstile verification failed'))
    expect(await checkSimPublic(ICCID)).toMatchObject({ ok: false, status: 'UNKNOWN_ERROR', message: expect.stringMatching(/security check/i) })
  })
})
