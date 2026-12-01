import { beforeEach, describe, expect, it, vi } from 'vitest'
import { publicApiClient } from '../../../config/publicApi'
import { withSignupSession } from '../../auth/flow/signupSession'
import { TurnstileError } from '../../auth/flow/turnstile'
import { RICA_UPLOAD_MESSAGES, uploadRicaDocumentPublic } from './publicRicaUpload'

vi.mock('../../../config/publicApi', () => ({
  publicApiClient: { put: vi.fn() },
  SIGNUP_SESSION_HEADER: 'X-Signup-Session',
}))
vi.mock('../../auth/flow/signupSession', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../auth/flow/signupSession')>()),
  withSignupSession: vi.fn(),
}))

const put = vi.mocked(publicApiClient.put)
const session = vi.mocked(withSignupSession)

const pdf = () => new File(['%PDF'], 'bill.pdf', { type: 'application/pdf' })

function httpError(status: number) {
  return Object.assign(new Error(`HTTP ${status}`), { isAxiosError: true, response: { status, data: {} } })
}

describe('uploadRicaDocumentPublic', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    session.mockImplementation((request) => request({ 'X-Signup-Session': 'token' }))
    put.mockResolvedValue({ status: 204 })
  })

  it.each(['id', 'poa'] as const)('puts the %s document as multipart under the session header', async (kind) => {
    const file = pdf()
    expect(await uploadRicaDocumentPublic(kind, file)).toEqual({ ok: true })

    const [url, body, config] = put.mock.calls[0]
    expect(url).toBe(`/public/signup-sessions/current/documents/${kind}`)
    expect(body).toBeInstanceOf(FormData)
    expect((body as FormData).get('file')).toBe(file)
    expect(config?.headers).toMatchObject({ 'X-Signup-Session': 'token', 'Content-Type': 'multipart/form-data' })
  })

  it('rejects an unsupported or oversize file before calling the API', async () => {
    const gif = new File(['x'], 'photo.gif', { type: 'image/gif' })
    expect(await uploadRicaDocumentPublic('id', gif)).toMatchObject({ ok: false, message: RICA_UPLOAD_MESSAGES.UNSUPPORTED_FILE_TYPE })

    const big = new File(['x'], 'big.pdf', { type: 'application/pdf' })
    Object.defineProperty(big, 'size', { value: 5 * 1024 * 1024 + 1 })
    expect(await uploadRicaDocumentPublic('id', big)).toMatchObject({ ok: false, message: RICA_UPLOAD_MESSAGES.FILE_TOO_LARGE })

    expect(session).not.toHaveBeenCalled()
  })

  it.each([
    [413, RICA_UPLOAD_MESSAGES.FILE_TOO_LARGE],
    [415, RICA_UPLOAD_MESSAGES.UNSUPPORTED_FILE_TYPE],
    [422, RICA_UPLOAD_MESSAGES.FILE_INFECTED],
    [429, RICA_UPLOAD_MESSAGES.RATE_LIMITED],
    [503, RICA_UPLOAD_MESSAGES.SCANNER_UNAVAILABLE],
    [500, RICA_UPLOAD_MESSAGES.UNKNOWN],
    [400, RICA_UPLOAD_MESSAGES.UNKNOWN],
  ])('maps HTTP %i to its own message', async (status, message) => {
    put.mockRejectedValue(httpError(status))
    expect(await uploadRicaDocumentPublic('poa', pdf())).toEqual({ ok: false, message })
  })

  it('reports a network failure', async () => {
    put.mockRejectedValue(Object.assign(new Error('Network Error'), { isAxiosError: true }))
    expect(await uploadRicaDocumentPublic('id', pdf())).toEqual({ ok: false, message: RICA_UPLOAD_MESSAGES.NETWORK })
  })

  it('reports a failed Turnstile check', async () => {
    session.mockRejectedValue(new TurnstileError('Turnstile verification failed'))
    expect(await uploadRicaDocumentPublic('id', pdf())).toEqual({ ok: false, message: RICA_UPLOAD_MESSAGES.VERIFICATION })
  })

  it('does not echo server details into the message', async () => {
    put.mockRejectedValue(Object.assign(httpError(422), { response: { status: 422, data: { message: 'EICAR-Test-File secret.pdf' } } }))
    const outcome = await uploadRicaDocumentPublic('id', pdf())
    expect(outcome).toMatchObject({ ok: false })
    expect(JSON.stringify(outcome)).not.toMatch(/EICAR|secret/)
  })
})
