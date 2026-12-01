import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '../../../config/api'
import { claimSignupOrder, SignupClaimError } from './signupClaim'
import { getSignupOrder, clearSignupOrder } from './signupOrderStore'
import { SignupSessionLostError, getStoredSignupSession } from './signupSession'
import { savePackageSelection, clearPackageSelection } from './packageSelectionStore'

vi.mock('../../../config/api', () => ({ apiClient: { post: vi.fn() } }))
vi.mock('../../../config/publicApi', () => ({
  publicApiClient: { post: vi.fn() },
  SIGNUP_SESSION_HEADER: 'X-Signup-Session',
}))

const post = vi.mocked(apiClient.post)

const claimBody = {
  orderId: 'order-1',
  planId: 'limes130',
  sim: { type: 'physical' },
  planPriceCents: 9900,
  simPriceCents: 2900,
  deliveryFeeCents: 6500,
  discountPercent: 0,
  totalCents: 19300,
  priceChanged: false,
  packageCode: null,
  packagePriceCents: null,
}

function storeSession(token = 'tok') {
  sessionStorage.setItem('limes_signup_session', JSON.stringify({ token, expiresAt: Date.now() + 3_600_000 }))
}

function apiError(status: number, data: unknown) {
  return Object.assign(new Error(`HTTP ${status}`), { isAxiosError: true, response: { status, data } })
}

describe('claimSignupOrder', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearSignupOrder()
    post.mockReset()
  })

  it('needs a session, and does not call the server without one', async () => {
    await expect(claimSignupOrder()).rejects.toBeInstanceOf(SignupSessionLostError)
    expect(post).not.toHaveBeenCalled()
  })

  it('posts with the session header, stores the order and clears the session', async () => {
    storeSession('tok')
    post.mockResolvedValue({ data: claimBody })

    const order = await claimSignupOrder()

    expect(post).toHaveBeenCalledWith('/signup/claim', null, { headers: { 'X-Signup-Session': 'tok' } })
    expect(order).toEqual({
      orderId: 'order-1',
      planId: 'limes130',
      simType: 'physical',
      planPriceCents: 9900,
      simPriceCents: 2900,
      deliveryFeeCents: 6500,
      discountPercent: 0,
      totalCents: 19300,
      priceChanged: false,
    })
    expect(getSignupOrder()).toEqual(order)
    expect(getStoredSignupSession()).toBeNull()
  })

  it('keeps the package fields when the claim includes a package', async () => {
    storeSession()
    post.mockResolvedValue({ data: { ...claimBody, packageCode: 'DATA5', packagePriceCents: 5000, priceChanged: true } })

    const order = await claimSignupOrder()

    expect(order).toMatchObject({ packageCode: 'DATA5', packagePriceCents: 5000, priceChanged: true })
  })

  it('keeps the ICCID of a SIM in hand from the selection, because the claim response leaves it out', async () => {
    storeSession()
    savePackageSelection({ planId: 'limes130', simOption: 'has-sim', iccid: '8927078220008762165' })
    post.mockResolvedValue({ data: { ...claimBody, sim: { type: 'has-sim' } } })

    const order = await claimSignupOrder()

    expect(order.iccid).toBe('8927078220008762165')
    clearPackageSelection()
  })

  it('turns a refused claim into a SignupClaimError carrying the server code', async () => {
    storeSession()
    post.mockRejectedValue(apiError(409, { error: 'SIGNUP_INCOMPLETE', message: 'Finish your details first.' }))

    const failure = await claimSignupOrder().catch((err: unknown) => err)

    expect(failure).toBeInstanceOf(SignupClaimError)
    expect(failure).toMatchObject({ code: 'SIGNUP_INCOMPLETE', message: 'Finish your details first.' })
    expect(getStoredSignupSession()).toBe('tok')
    expect(getSignupOrder()).toBeNull()
  })

  it('treats an expired or rejected session as lost and clears it', async () => {
    storeSession()
    post.mockRejectedValue(apiError(410, { error: 'SESSION_EXPIRED' }))

    await expect(claimSignupOrder()).rejects.toBeInstanceOf(SignupSessionLostError)
    expect(getStoredSignupSession()).toBeNull()
    expect(getSignupOrder()).toBeNull()
  })

  it('rethrows a network failure as it is', async () => {
    storeSession()
    const network = new Error('Network Error')
    post.mockRejectedValue(network)

    await expect(claimSignupOrder()).rejects.toBe(network)
    expect(getStoredSignupSession()).toBe('tok')
  })

  it('rejects a response it cannot read', async () => {
    storeSession()
    post.mockResolvedValue({ data: { orderId: 'order-1' } })

    await expect(claimSignupOrder()).rejects.toThrow('Unexpected claim response')
    expect(getSignupOrder()).toBeNull()
  })
})
