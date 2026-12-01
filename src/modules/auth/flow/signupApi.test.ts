import { beforeEach, describe, expect, it, vi } from 'vitest'
import { publicApiClient } from '../../../config/publicApi'
import { clearSignupSession, getStoredSignupSession, withSignupSession } from './signupSession'
import { TurnstileError } from './turnstile'
import {
  describeSignupError,
  discardSignupSession,
  fetchUploadedDocuments,
  parseDraftQuote,
  saveSignupDetails,
  saveSignupDraft,
  toDetailsPayload,
} from './signupApi'
import type { PreLoginDetailsValues } from '../validation/preLoginDetailsSchema'

vi.mock('../../../config/publicApi', () => ({
  publicApiClient: { put: vi.fn(), delete: vi.fn(), get: vi.fn() },
  SIGNUP_SESSION_HEADER: 'X-Signup-Session',
}))
vi.mock('./signupSession', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./signupSession')>()),
  withSignupSession: vi.fn(),
  clearSignupSession: vi.fn(),
  getStoredSignupSession: vi.fn(),
}))

const put = vi.mocked(publicApiClient.put)
const del = vi.mocked(publicApiClient.delete)
const get = vi.mocked(publicApiClient.get)
const stored = vi.mocked(getStoredSignupSession)
const session = vi.mocked(withSignupSession)
const headers = { 'X-Signup-Session': 'token' }

const address = {
  streetNo: '12',
  streetName: 'Church Street',
  suburb: 'Sea Point',
  city: 'Cape Town',
  stateOrProvince: 'Western Cape',
  postCode: '8005',
  country: 'South Africa',
}
const quoteBody = {
  planId: 'limes130',
  sim: { type: 'physical', iccid: null, deliveryAddress: null },
  planPriceCents: 9900,
  simPriceCents: 2900,
  deliveryFeeCents: 6500,
  discountPercent: 0,
  totalCents: 19300,
}

const values = {
  title: 'Mr',
  firstname: 'John',
  lastname: 'Doe',
  idType: 'PASSPORT',
  idNumber: 'A12345678',
  billEmail: 'john@example.com',
  streetAddress: '12 Church Street',
  suburb: 'Durbanville',
  city: 'Cape Town',
  stateOrProvince: 'Western Cape',
  postCode: '7550',
  country: 'South Africa',
} as PreLoginDetailsValues

function httpError(status: number, error?: string) {
  return Object.assign(new Error(`HTTP ${status}`), {
    isAxiosError: true,
    response: { status, data: error ? { error } : {} },
  })
}

describe('signupApi', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    session.mockImplementation((request) => request(headers))
  })

  describe('parseDraftQuote', () => {
    it('accepts the server shape', () => {
      expect(parseDraftQuote(quoteBody)).toMatchObject({ planId: 'limes130', totalCents: 19300 })
    })

    it.each([
      ['null', null],
      ['a missing plan id', { ...quoteBody, planId: '' }],
      ['an unknown SIM type', { ...quoteBody, sim: { type: 'satellite' } }],
      ['a non-numeric amount', { ...quoteBody, totalCents: '19300' }],
      ['a negative amount', { ...quoteBody, deliveryFeeCents: -1 }],
    ])('rejects %s', (_label, body) => {
      expect(parseDraftQuote(body)).toBeNull()
    })
  })

  describe('saveSignupDraft', () => {
    it('sends the plan, SIM choice and delivery address (never prices) and returns the quote', async () => {
      put.mockResolvedValue({ data: quoteBody })
      const quote = await saveSignupDraft({ planId: 'limes130', simOption: 'physical', iccid: 'stale' }, address)
      expect(put).toHaveBeenCalledWith(
        '/public/signup-sessions/current/draft',
        { planId: 'limes130', sim: { type: 'physical', iccid: null, deliveryAddress: address } },
        { headers },
      )
      expect(quote.totalCents).toBe(19300)
    })

    it('refuses a physical draft without a delivery address, before any request', async () => {
      await expect(saveSignupDraft({ planId: 'limes130', simOption: 'physical' })).rejects.toThrow(/delivery address/)
      expect(put).not.toHaveBeenCalled()
    })

    it('sends the ICCID only for a SIM already in hand', async () => {
      put.mockResolvedValue({ data: { ...quoteBody, sim: { type: 'has-sim', iccid: '8927078220008762165' } } })
      await saveSignupDraft({ planId: 'limes130', simOption: 'has-sim', iccid: '8927078220008762165' })
      expect(put.mock.calls[0][1]).toMatchObject({ sim: { type: 'has-sim', iccid: '8927078220008762165' } })
    })

    it('rejects an unexpected response', async () => {
      put.mockResolvedValue({ data: { nope: true } })
      await expect(saveSignupDraft({ planId: 'limes130', simOption: 'esim' })).rejects.toThrow(/unexpected/i)
    })
  })

  describe('details', () => {
    it('splits the street address and nests the address', () => {
      expect(toDetailsPayload(values)).toEqual({
        title: 'Mr',
        firstname: 'John',
        lastname: 'Doe',
        idType: 'PASSPORT',
        idNumber: 'A12345678',
        billEmail: 'john@example.com',
        address: {
          streetNo: '12',
          streetName: 'Church Street',
          suburb: 'Durbanville',
          city: 'Cape Town',
          stateOrProvince: 'Western Cape',
          postCode: '7550',
          country: 'South Africa',
        },
      })
    })

    it('puts the details under the session header', async () => {
      put.mockResolvedValue({ data: undefined })
      await saveSignupDetails(values)
      expect(put).toHaveBeenCalledWith(
        '/public/signup-sessions/current/details',
        expect.objectContaining({ address: expect.objectContaining({ streetNo: '12' }) }),
        { headers },
      )
    })
  })

  describe('discardSignupSession', () => {
    it('deletes the session and forgets it locally', async () => {
      del.mockResolvedValue({ status: 204 })
      await discardSignupSession()
      expect(del).toHaveBeenCalledWith('/public/signup-sessions/current', { headers })
      expect(clearSignupSession).toHaveBeenCalled()
    })

    it('still forgets the session locally when the delete fails', async () => {
      del.mockRejectedValue(httpError(401))
      await expect(discardSignupSession()).resolves.toBeUndefined()
      expect(clearSignupSession).toHaveBeenCalled()
    })
  })

  describe('fetchUploadedDocuments', () => {
    it('reads the document flags with the stored session', async () => {
      stored.mockReturnValue('token')
      get.mockResolvedValue({ data: { expiresAt: 'x', detailsSaved: false, draft: null, documents: { id: true, poa: false } } })
      expect(await fetchUploadedDocuments()).toEqual({ id: true, poa: false })
      expect(get).toHaveBeenCalledWith('/public/signup-sessions/current', { headers: { 'X-Signup-Session': 'token' } })
    })

    it('does nothing without a stored session, so no session or security check is created', async () => {
      stored.mockReturnValue(null)
      expect(await fetchUploadedDocuments()).toBeNull()
      expect(get).not.toHaveBeenCalled()
      expect(session).not.toHaveBeenCalled()
    })

    it('returns null when the response has no documents', async () => {
      stored.mockReturnValue('token')
      get.mockResolvedValue({ data: { expiresAt: 'x' } })
      expect(await fetchUploadedDocuments()).toBeNull()
    })

    it('forgets a session the server no longer knows, and returns null on other failures', async () => {
      stored.mockReturnValue('token')
      get.mockRejectedValueOnce(httpError(401, 'SESSION_REQUIRED'))
      expect(await fetchUploadedDocuments()).toBeNull()
      expect(clearSignupSession).toHaveBeenCalledTimes(1)

      get.mockRejectedValueOnce(httpError(410, 'SESSION_EXPIRED'))
      expect(await fetchUploadedDocuments()).toBeNull()
      expect(clearSignupSession).toHaveBeenCalledTimes(2)

      get.mockRejectedValueOnce(httpError(500))
      expect(await fetchUploadedDocuments()).toBeNull()
      expect(clearSignupSession).toHaveBeenCalledTimes(2)
    })
  })

  describe('describeSignupError', () => {
    it('gives each failure a specific message', () => {
      expect(describeSignupError(new TurnstileError('x'))).toMatch(/security check/i)
      expect(describeSignupError(Object.assign(new Error('x'), { isAxiosError: true }))).toMatch(/connection/i)
      expect(describeSignupError(httpError(400))).toMatch(/check them/i)
      expect(describeSignupError(httpError(429))).toMatch(/wait/i)
      expect(describeSignupError(httpError(500))).toMatch(/something went wrong/i)
      expect(describeSignupError(new Error('x'))).toMatch(/something went wrong/i)
    })
  })
})
