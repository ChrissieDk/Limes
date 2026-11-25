import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import CartPage from './CartPage'
import { clearPackageSelection, savePackageSelection } from '../flow/packageSelectionStore'
import { clearCustomPlan, saveCustomPlan } from '../flow/customPlanStore'
import { saveSignupDraft, type SignupDraftQuote } from '../flow/signupApi'
import { clearQuote } from '../flow/signupQuoteStore'

const mockAuth = vi.hoisted(() => ({ user: null as { uid: string } | null }))
vi.mock('../hooks/useAuthState', () => ({ useAuthState: () => ({ ready: true, user: mockAuth.user }) }))
vi.mock('../components/Navbar', () => ({ default: () => <nav /> }))
vi.mock('../components/Footer', () => ({ default: () => <footer /> }))
vi.mock('../flow/signupApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../flow/signupApi')>()),
  saveSignupDraft: vi.fn(),
}))

const draft = vi.mocked(saveSignupDraft)
const serverQuote: SignupDraftQuote = {
  planId: 'limes130',
  sim: { type: 'physical', iccid: null, deliveryAddress: null },
  planPriceCents: 10500,
  simPriceCents: 3000,
  deliveryFeeCents: 7000,
  discountPercent: 10,
  totalCents: 19450,
}

function renderCart() {
  const router = createMemoryRouter(
    [
      { path: '/cart', element: <CartPage /> },
      { path: '/subscriptions', element: <div>All subscriptions</div> },
      { path: '/subscriptions/:planId/configure', element: <div>Configure page</div> },
      { path: '/your-details', element: <div>Details page</div> },
      { path: '/checkout', element: <div>Checkout page</div> },
    ],
    { initialEntries: ['/cart'] },
  )
  render(<RouterProvider router={router} />)
}

describe('CartPage', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearPackageSelection()
    mockAuth.user = null
    clearCustomPlan()
    clearQuote()
    // Default: the server can't quote (e.g. plan not seeded yet), so the cart keeps its local prices.
    draft.mockReset().mockRejectedValue(new Error('not available'))
  })

  it('redirects to /subscriptions when the cart is empty', async () => {
    renderCart()
    expect(await screen.findByText('All subscriptions')).toBeInTheDocument()
  })

  it('shows plan, physical SIM, delivery and totals', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'physical', inCart: true })
    renderCart()
    expect(await screen.findByText('Limes130')).toBeInTheDocument()
    expect(screen.getByText('I want a physical Limes SIM')).toBeInTheDocument()
    expect(screen.getByText('SIM delivery')).toBeInTheDocument()
    expect(screen.getByTestId('due-today')).toHaveTextContent('R193')
    expect(screen.getByTestId('monthly-total')).toHaveTextContent('R99')
    expect(screen.queryByText(/discount on/)).not.toBeInTheDocument()
  })

  it('omits delivery for SIM in hand', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'has-sim', iccid: '8927078220008762165', inCart: true })
    renderCart()
    expect(await screen.findByText('Limes130')).toBeInTheDocument()
    expect(screen.queryByText('SIM delivery')).not.toBeInTheDocument()
    expect(screen.getByTestId('due-today')).toHaveTextContent('R99')
  })

  it('edit links and buttons navigate', async () => {
    const user = userEvent.setup()
    savePackageSelection({ planId: 'limes130', simOption: 'physical', inCart: true })
    renderCart()
    await user.click(await screen.findByRole('link', { name: /Change SIM option/ }))
    expect(await screen.findByText('Configure page')).toBeInTheDocument()
  })

  it('Continue goes to your details', async () => {
    const user = userEvent.setup()
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    renderCart()
    await user.click(await screen.findByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('Details page')).toBeInTheDocument()
  })

  it('Continue goes to details for guests', async () => {
    const user = userEvent.setup()
    savePackageSelection({ planId: 'limes130', simOption: 'physical', inCart: true })
    renderCart()
    await user.click(await screen.findByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('Details page')).toBeInTheDocument()
  })

  it('Continue skips details and documents for signed-in customers', async () => {
    const user = userEvent.setup()
    mockAuth.user = { uid: 'u1' }
    savePackageSelection({ planId: 'limes130', simOption: 'physical', inCart: true })
    renderCart()
    await user.click(await screen.findByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('Checkout page')).toBeInTheDocument()
  })

  it('shows a built plan with the builder total and links back to the builder', async () => {
    saveCustomPlan({ airtime: 30, data: 100, sms: 10, voice: 10, whatsapp: 0 })
    savePackageSelection({ planId: 'custom', simOption: 'esim', inCart: true })
    renderCart()
    expect(await screen.findByText('Your own plan')).toBeInTheDocument()
    expect(screen.getByTestId('monthly-total')).toHaveTextContent('R150')
    expect(screen.getByRole('link', { name: /Change plan/ })).toHaveAttribute('href', '/subscriptions#build')
  })

  it('redirects when the built plan is missing', async () => {
    savePackageSelection({ planId: 'custom', simOption: 'esim', inCart: true })
    renderCart()
    expect(await screen.findByText('All subscriptions')).toBeInTheDocument()
  })

  it('shows the server quote for guests once the draft is saved', async () => {
    draft.mockResolvedValue(serverQuote)
    savePackageSelection({ planId: 'limes130', simOption: 'physical', inCart: true })
    renderCart()
    expect(await screen.findByTestId('due-today')).toHaveTextContent('R194.50')
    expect(screen.getByTestId('monthly-total')).toHaveTextContent('R105')
    expect(draft).toHaveBeenCalledWith({ planId: 'limes130', simOption: 'physical', iccid: undefined })
  })

  it('does not save a guest draft for signed-in customers', async () => {
    mockAuth.user = { uid: 'u1' }
    savePackageSelection({ planId: 'limes130', simOption: 'physical', inCart: true })
    renderCart()
    expect(await screen.findByTestId('due-today')).toHaveTextContent('R193')
    expect(draft).not.toHaveBeenCalled()
  })

  it('does not save a draft for a built plan, which the server has no plan for', async () => {
    saveCustomPlan({ airtime: 30, data: 100, sms: 10, voice: 10, whatsapp: 0 })
    savePackageSelection({ planId: 'custom', simOption: 'esim', inCart: true })
    renderCart()
    expect(await screen.findByText('Your own plan')).toBeInTheDocument()
    expect(draft).not.toHaveBeenCalled()
  })
})
