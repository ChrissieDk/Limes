import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import CheckoutPage from './CheckoutPage'
import { clearPackageSelection, getPackageSelection, savePackageSelection } from '../flow/packageSelectionStore'
import { clearDetailsDraft, saveDetailsDraft } from '../flow/detailsDraftStore'
import { clearCustomPlan, saveCustomPlan } from '../flow/customPlanStore'
import { fetchSignupSessionState, saveSignupDraft, type SignupDraftQuote } from '../flow/signupApi'
import { claimSignupOrder, SignupClaimError } from '../flow/signupClaim'
import { TEST_CATALOGUE } from '../../../test/publicCatalogue'

const mockAuth = vi.hoisted(() => ({ user: null as { uid: string } | null }))
vi.mock('../hooks/useAuthState', () => ({ useAuthState: () => ({ ready: true, user: mockAuth.user }) }))
vi.mock('../components/Navbar', () => ({ default: () => <nav /> }))
vi.mock('../components/Footer', () => ({ default: () => <footer /> }))
vi.mock('../../catalog/services/publicPlans', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../catalog/services/publicPlans')>()
  return { ...actual, loadPublicPlanCatalogue: vi.fn(async () => TEST_CATALOGUE) }
})
vi.mock('../flow/signupApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../flow/signupApi')>()),
  fetchSignupSessionState: vi.fn(),
  saveSignupDraft: vi.fn(),
}))
vi.mock('../flow/signupClaim', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../flow/signupClaim')>()),
  claimSignupOrder: vi.fn(),
}))

const sessionState = vi.mocked(fetchSignupSessionState)
const draft = vi.mocked(saveSignupDraft)
const claim = vi.mocked(claimSignupOrder)

const COMPLETE_DETAILS = {
  streetAddress: '12 Protea Street',
  suburb: 'Pearly Beach',
  city: 'Gansbaai',
  stateOrProvince: 'Western Cape',
  postCode: '7220',
  country: 'South Africa',
}

const serverQuote: SignupDraftQuote = {
  planId: 'limes130',
  sim: { type: 'physical', iccid: null, deliveryAddress: null },
  planPriceCents: 9900,
  simPriceCents: 2900,
  deliveryFeeCents: 6500,
  discountPercent: 0,
  totalCents: 19300,
}

const complete = { detailsSaved: true, documents: { id: true, poa: true } }

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/checkout', element: <CheckoutPage /> },
      { path: '/subscriptions', element: <div>All subscriptions</div> },
      { path: '/upload-documents', element: <div>Documents page</div> },
      { path: '/your-details', element: <div>Details page</div> },
      { path: '/register', element: <div>Register page</div> },
      { path: '/pay', element: <div>Pay page</div> },
    ],
    { initialEntries: ['/checkout'] },
  )
  render(<RouterProvider router={router} />)
}

describe('CheckoutPage', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearPackageSelection()
    clearDetailsDraft()
    clearCustomPlan()
    mockAuth.user = null
    sessionState.mockReset().mockResolvedValue(complete)
    draft.mockReset().mockResolvedValue(serverQuote)
    claim.mockReset()
  })

  it('redirects when nothing is in the cart', async () => {
    renderPage()
    expect(await screen.findByText('All subscriptions')).toBeInTheDocument()
    expect(draft).not.toHaveBeenCalled()
  })

  it('shows the server quote, the combined physical SIM line and the shipping address from the details', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'physical', inCart: true })
    saveDetailsDraft(COMPLETE_DETAILS)
    renderPage()
    expect(await screen.findByText('Limes130')).toBeInTheDocument()
    expect(screen.getByText('R94')).toBeInTheDocument()
    expect(screen.getByTestId('order-total')).toHaveTextContent('R193')
    expect(screen.getByTestId('monthly-total')).toHaveTextContent('R99')
    expect(screen.getByText('12 Protea Street, Pearly Beach, 7220, South Africa')).toBeInTheDocument()
  })

  it('saves the draft with the delivery address for a physical SIM', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'physical', inCart: true })
    saveDetailsDraft(COMPLETE_DETAILS)
    renderPage()
    await screen.findByText('Limes130')
    expect(draft).toHaveBeenCalledWith(
      { planId: 'limes130', simOption: 'physical', iccid: undefined },
      {
        streetNo: '12',
        streetName: 'Protea Street',
        suburb: 'Pearly Beach',
        city: 'Gansbaai',
        stateOrProvince: 'Western Cape',
        postCode: '7220',
        country: 'South Africa',
      },
    )
  })

  it('hides shipping and saves the draft without an address for eSIM', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    draft.mockResolvedValue({ ...serverQuote, sim: { type: 'esim', iccid: null, deliveryAddress: null }, deliveryFeeCents: 0, totalCents: 12800 })
    renderPage()
    expect(await screen.findByText('Limes130')).toBeInTheDocument()
    expect(screen.queryByText('Shipping address')).not.toBeInTheDocument()
    expect(draft).toHaveBeenCalledWith({ planId: 'limes130', simOption: 'esim', iccid: undefined }, null)
  })

  it('sends a guest without details back to /your-details, before any draft is saved', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    sessionState.mockResolvedValue({ detailsSaved: false, documents: { id: false, poa: false } })
    renderPage()
    expect(await screen.findByText('Details page')).toBeInTheDocument()
    expect(draft).not.toHaveBeenCalled()
  })

  it('sends a guest with details but no documents to /upload-documents', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    sessionState.mockResolvedValue({ detailsSaved: true, documents: { id: true, poa: false } })
    renderPage()
    expect(await screen.findByText('Documents page')).toBeInTheDocument()
    expect(draft).not.toHaveBeenCalled()
  })

  it('sends a physical SIM with no complete address back to /your-details', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'physical', inCart: true })
    saveDetailsDraft({ streetAddress: '12 Protea Street' })
    renderPage()
    expect(await screen.findByText('Details page')).toBeInTheDocument()
    expect(draft).not.toHaveBeenCalled()
  })

  it('sends a guest to /your-details when there is no session at all', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    sessionState.mockResolvedValue(null)
    renderPage()
    expect(await screen.findByText('Details page')).toBeInTheDocument()
  })

  it('shows a retryable error when the draft cannot be saved, then recovers', async () => {
    const user = userEvent.setup()
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    draft.mockRejectedValueOnce(new Error('network'))
    renderPage()
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't save your order")
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByTestId('order-total')).toHaveTextContent('R193')
  })

  it('defaults to SnapScan, does not offer Apple Pay, and saves the chosen method', async () => {
    const user = userEvent.setup()
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    renderPage()
    expect(await screen.findByRole('radio', { name: 'SnapScan' })).toBeChecked()
    expect(screen.queryByRole('radio', { name: 'Apple Pay' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'EFT' }))
    expect(screen.getByRole('radio', { name: 'EFT' })).toBeChecked()
    expect(getPackageSelection()?.paymentMethod).toBe('eft')
  })

  it('treats a saved Apple Pay choice as the SnapScan default', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true, paymentMethod: 'apple-pay' })
    renderPage()
    expect(await screen.findByRole('radio', { name: 'SnapScan' })).toBeChecked()
  })

  it('Edit goes to details for the shipping address', async () => {
    const user = userEvent.setup()
    savePackageSelection({ planId: 'limes130', simOption: 'physical', inCart: true })
    saveDetailsDraft(COMPLETE_DETAILS)
    renderPage()
    await user.click(await screen.findByRole('link', { name: 'Edit shipping address' }))
    expect(await screen.findByText('Details page')).toBeInTheDocument()
  })

  it('Back goes to documents for everyone', async () => {
    mockAuth.user = { uid: 'u1' }
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    renderPage()
    expect(await screen.findByRole('link', { name: 'Back' })).toHaveAttribute('href', '/upload-documents')
  })

  it('a guest continues to registration with the chosen payment method saved', async () => {
    const user = userEvent.setup()
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('Register page')).toBeInTheDocument()
    expect(getPackageSelection()?.paymentMethod).toBe('snapscan')
    expect(claim).not.toHaveBeenCalled()
  })

  it('a signed-in customer claims the order here and goes to payment', async () => {
    const user = userEvent.setup()
    mockAuth.user = { uid: 'u1' }
    savePackageSelection({ planId: 'limes130', simOption: 'has-sim', iccid: '8927078220008762165', inCart: true })
    claim.mockResolvedValue({
      orderId: 'o1',
      planId: 'limes130',
      simType: 'has-sim',
      planPriceCents: 9900,
      simPriceCents: 0,
      deliveryFeeCents: 0,
      discountPercent: 0,
      totalCents: 9900,
      priceChanged: false,
    })
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('Pay page')).toBeInTheDocument()
    expect(claim).toHaveBeenCalledTimes(1)
  })

  it('a signed-in customer sees the claim failure on the page when the order cannot be placed', async () => {
    const user = userEvent.setup()
    mockAuth.user = { uid: 'u1' }
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    claim.mockRejectedValue(new SignupClaimError('UNKNOWN', 'We could not place your order.'))
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Continue' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not place your order.')
    expect(screen.queryByText('Pay page')).not.toBeInTheDocument()
  })

  it('a plan that is no longer available sends a signed-in customer back to the plan list', async () => {
    const user = userEvent.setup()
    mockAuth.user = { uid: 'u1' }
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    claim.mockRejectedValue(new SignupClaimError('PLAN_UNAVAILABLE', 'That plan is not available.'))
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('All subscriptions')).toBeInTheDocument()
  })

  it('checks out a built plan at the server quote', async () => {
    saveCustomPlan({ airtime: 30, data: 100, sms: 10, voice: 10, whatsapp: 0 })
    savePackageSelection({ planId: 'custom', simOption: 'esim', inCart: true })
    draft.mockResolvedValue({
      ...serverQuote,
      planId: 'custom',
      sim: { type: 'esim', iccid: null, deliveryAddress: null },
      planPriceCents: 15000,
      deliveryFeeCents: 0,
      totalCents: 17900,
    })
    renderPage()
    expect(await screen.findByText('Your own plan')).toBeInTheDocument()
    expect(screen.getByTestId('order-total')).toHaveTextContent('R179')
    expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument()
    expect(screen.queryByText(/can't be checked out yet/)).not.toBeInTheDocument()
    expect(draft).toHaveBeenCalledWith({ planId: 'custom', simOption: 'esim', iccid: undefined }, null)
  })
})
