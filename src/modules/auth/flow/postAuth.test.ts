import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  continuePurchaseAfterAuth,
  postAuthDestination,
  routeForClaimError,
  DETAILS_PATH,
  DOCUMENTS_PATH,
} from './postAuth'
import { SignupClaimError } from './signupClaim'
import { savePackageSelection, clearPackageSelection } from './packageSelectionStore'
import { saveSignupOrder, clearSignupOrder } from './signupOrderStore'
import { SignupSessionLostError, SIGNUP_SESSION_LOST_MESSAGE } from './signupSession'
import { userService } from '../services/userService'
import { getPostAuthRedirectPath } from '../utils/getPostAuthRedirect'
import { fetchSignupSessionState } from './signupApi'
import { claimSignupOrder } from './signupClaim'
import { getPlanForFlow } from './planLookup'

vi.mock('../services/userService', () => ({ userService: { getCurrentUser: vi.fn() } }))
vi.mock('../utils/getPostAuthRedirect', () => ({ getPostAuthRedirectPath: vi.fn(async () => '/dashboard') }))
vi.mock('./signupApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./signupApi')>()),
  fetchSignupSessionState: vi.fn(),
}))
vi.mock('./planLookup', () => ({ getPlanForFlow: vi.fn() }))
vi.mock('./signupClaim', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./signupClaim')>()),
  claimSignupOrder: vi.fn(),
}))

const getUser = vi.mocked(userService.getCurrentUser)
const sessionState = vi.mocked(fetchSignupSessionState)
const claim = vi.mocked(claimSignupOrder)
const planLookup = vi.mocked(getPlanForFlow)
const plan130 = {
  plan: { id: 'limes130', name: 'Limes130', priceCents: 13000, productId: '1001', features: [{ label: '10GB' }] },
  fees: { simPriceCents: 0, deliveryFeeCents: 6500 },
}
const complete = { detailsSaved: true, documents: { id: true, poa: true } }

const noSim = { id: '1', externalId: 'x', emailAddress: 'a@b.co', displayName: 'A', msisdns: [] }
const withSim = { ...noSim, msisdns: [{ msisdn: '27612345678', hasActiveSubscription: true, isAutoRenewing: false, subscriptionStatus: 'active' }] }

describe('continuePurchaseAfterAuth', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearPackageSelection()
    clearSignupOrder()
    getUser.mockReset().mockResolvedValue(noSim)
    sessionState.mockReset().mockResolvedValue(complete)
    claim.mockReset().mockResolvedValue({} as never)
  })

  it('does nothing without a pending purchase', async () => {
    expect(await continuePurchaseAfterAuth()).toBeNull()
    expect(getUser).not.toHaveBeenCalled()
  })

  it('leaves an account that already has a SIM to the usual redirect', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim' })
    getUser.mockResolvedValue(withSim)
    expect(await continuePurchaseAfterAuth()).toBeNull()
    expect(claim).not.toHaveBeenCalled()
  })

  it('sends an existing customer (RICA done, has a line) to buy the plan from the dashboard', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'physical', inCart: true })
    getUser.mockResolvedValue({ ...withSim, ricaComplete: true })
    planLookup.mockResolvedValue(plan130 as never)

    const route = await continuePurchaseAfterAuth()

    expect(route?.path).toBe('/dashboard')
    expect(route?.state?.selectedPackage).toMatchObject({
      name: 'Limes130',
      signupPlanId: 'limes130',
      simStatus: 'needs-sim',
      deliveryCents: 6500,
      isSignupPlan: true,
    })
    expect(claim).not.toHaveBeenCalled()
    expect(sessionState).not.toHaveBeenCalled()
  })

  it('carries the ICCID of a SIM in hand to the dashboard purchase', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'has-sim', iccid: '8927078220008762165' })
    getUser.mockResolvedValue({ ...withSim, ricaComplete: true })
    planLookup.mockResolvedValue(plan130 as never)

    const route = await continuePurchaseAfterAuth()

    expect(route?.state?.selectedPackage).toMatchObject({ simStatus: 'has-sim', iccid: '8927078220008762165' })
  })

  it('falls back to the usual redirect when the picked plan cannot be loaded', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'physical' })
    getUser.mockResolvedValue({ ...withSim, ricaComplete: true })
    planLookup.mockRejectedValue(new Error('offline'))
    expect(await continuePurchaseAfterAuth()).toBeNull()
  })

  it('leaves the usual redirect in place when the account cannot be read', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim' })
    getUser.mockRejectedValue(new Error('offline'))
    expect(await continuePurchaseAfterAuth()).toBeNull()
  })

  it('claims a built plan like any other plan once the session is complete', async () => {
    savePackageSelection({ planId: 'custom', simOption: 'esim' })
    expect(await continuePurchaseAfterAuth()).toEqual({ path: '/pay' })
    expect(claim).toHaveBeenCalledOnce()
  })

  it('goes straight to payment when the order was already claimed in this tab', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim' })
    saveSignupOrder({
      orderId: 'order-1',
      planId: 'limes130',
      simType: 'esim',
      planPriceCents: 9900,
      simPriceCents: 2900,
      deliveryFeeCents: 0,
      discountPercent: 0,
      totalCents: 12800,
      priceChanged: false,
    })
    expect(await continuePurchaseAfterAuth()).toEqual({ path: '/pay' })
    expect(sessionState).not.toHaveBeenCalled()
  })

  it('sends a customer with no session back to details, without a message', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim' })
    sessionState.mockResolvedValue(null)
    expect(await continuePurchaseAfterAuth()).toEqual({ path: DETAILS_PATH })
  })

  it('sends a lost session back to details with the session-expired message', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim' })
    sessionState.mockRejectedValue(new SignupSessionLostError())
    expect(await continuePurchaseAfterAuth()).toEqual({
      path: DETAILS_PATH,
      state: { flowError: SIGNUP_SESSION_LOST_MESSAGE },
    })
  })

  it('sends a customer without details to /your-details', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim' })
    sessionState.mockResolvedValue({ detailsSaved: false, documents: { id: false, poa: false } })
    expect(await continuePurchaseAfterAuth()).toEqual({ path: DETAILS_PATH })
  })

  it('sends a customer with incomplete documents to /upload-documents', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim' })
    sessionState.mockResolvedValue({ detailsSaved: true, documents: { id: true, poa: false } })
    expect(await continuePurchaseAfterAuth()).toEqual({ path: DOCUMENTS_PATH })
  })

  it('claims the order and goes to payment once everything is in place', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim' })
    expect(await continuePurchaseAfterAuth()).toEqual({ path: '/pay' })
    expect(claim).toHaveBeenCalledTimes(1)
  })

  it('routes a refused claim to the step that fixes it', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim' })
    claim.mockRejectedValue(new SignupClaimError('DOCUMENTS_UNAVAILABLE', 'Documents are not ready.'))
    expect(await continuePurchaseAfterAuth()).toEqual({
      path: DOCUMENTS_PATH,
      state: { flowError: 'Documents are not ready.' },
    })
  })
})

describe('routeForClaimError', () => {
  it('sends an incomplete draft to checkout, which saves it', () => {
    expect(routeForClaimError(new SignupClaimError('SIGNUP_INCOMPLETE', 'x'), 'limes130')).toEqual({ path: '/checkout' })
  })

  it('sends an unavailable plan back to the plan list', () => {
    expect(routeForClaimError(new SignupClaimError('PLAN_UNAVAILABLE', 'x'), 'limes130')).toEqual({
      path: '/subscriptions',
      state: { flowError: 'That plan is no longer available. Please choose another.' },
    })
  })

  it('sends an unavailable SIM back to its configure step', () => {
    expect(routeForClaimError(new SignupClaimError('ICCID_NOT_AVAILABLE', 'x'), 'limes130')).toMatchObject({
      path: '/subscriptions/limes130/configure',
    })
  })

  it('keeps unknown refusals on checkout with the server message', () => {
    expect(routeForClaimError(new SignupClaimError('WHATEVER', 'Try later.'), 'limes130')).toEqual({
      path: '/checkout',
      state: { flowError: 'Try later.' },
    })
  })

  it('keeps unexpected failures on checkout with a generic message', () => {
    expect(routeForClaimError(new Error('boom'), 'limes130')).toEqual({
      path: '/checkout',
      state: { flowError: 'We could not create your order. Please try again.' },
    })
  })
})

describe('postAuthDestination', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearPackageSelection()
    clearSignupOrder()
    getUser.mockReset().mockResolvedValue(noSim)
    sessionState.mockReset().mockResolvedValue(complete)
    claim.mockReset().mockResolvedValue({} as never)
  })

  it('uses the purchase when there is one', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim' })
    expect(await postAuthDestination()).toEqual({ path: '/pay' })
  })

  it('otherwise uses the usual redirect', async () => {
    expect(await postAuthDestination()).toEqual({ path: '/dashboard' })
    expect(getPostAuthRedirectPath).toHaveBeenCalled()
  })
})
