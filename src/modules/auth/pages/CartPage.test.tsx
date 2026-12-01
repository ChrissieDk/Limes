import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import CartPage from './CartPage'
import { clearPackageSelection, savePackageSelection } from '../flow/packageSelectionStore'
import { clearCustomPlan, saveCustomPlan } from '../flow/customPlanStore'
import { saveSignupDraft } from '../flow/signupApi'
import { loadPublicPlanCatalogue } from '../../catalog/services/publicPlans'
import { TEST_CATALOGUE } from '../../../test/publicCatalogue'

vi.mock('../components/Navbar', () => ({ default: () => <nav /> }))
vi.mock('../components/Footer', () => ({ default: () => <footer /> }))
vi.mock('../../catalog/services/publicPlans', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../catalog/services/publicPlans')>()
  return { ...actual, loadPublicPlanCatalogue: vi.fn(async () => TEST_CATALOGUE) }
})
vi.mock('../flow/signupApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../flow/signupApi')>()),
  saveSignupDraft: vi.fn(),
}))

const draft = vi.mocked(saveSignupDraft)
const catalogue = vi.mocked(loadPublicPlanCatalogue)

function renderCart() {
  const router = createMemoryRouter(
    [
      { path: '/cart', element: <CartPage /> },
      { path: '/subscriptions', element: <div>All subscriptions</div> },
      { path: '/subscriptions/:planId/configure', element: <div>Configure page</div> },
      { path: '/your-details', element: <div>Details page</div> },
    ],
    { initialEntries: ['/cart'] },
  )
  render(<RouterProvider router={router} />)
}

describe('CartPage', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearPackageSelection()
    clearCustomPlan()
    draft.mockReset()
    catalogue.mockClear()
  })

  it('redirects to /subscriptions when the cart is empty', async () => {
    renderCart()
    expect(await screen.findByText('All subscriptions')).toBeInTheDocument()
  })

  it('shows plan, physical SIM, delivery and totals from the catalogue fees', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'physical', inCart: true })
    renderCart()
    expect(await screen.findByText('Limes130')).toBeInTheDocument()
    expect(screen.getByText('I want a physical Limes SIM')).toBeInTheDocument()
    expect(screen.getByText('SIM delivery')).toBeInTheDocument()
    expect(screen.getByText('R65')).toBeInTheDocument()
    expect(screen.getByTestId('due-today')).toHaveTextContent('R193')
    expect(screen.getByTestId('monthly-total')).toHaveTextContent('R99')
    expect(screen.queryByText(/discount on/)).not.toBeInTheDocument()
  })

  it('charges the SIM fee for eSIM, as the server quote does, with no delivery', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    renderCart()
    expect(await screen.findByText('Limes130')).toBeInTheDocument()
    expect(screen.queryByText('SIM delivery')).not.toBeInTheDocument()
    expect(screen.getByTestId('due-today')).toHaveTextContent('R128')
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

  it('Continue goes to your details for guests and signed-in customers alike', async () => {
    const user = userEvent.setup()
    savePackageSelection({ planId: 'limes130', simOption: 'physical', inCart: true })
    renderCart()
    await user.click(await screen.findByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('Details page')).toBeInTheDocument()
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

  it('shows a retryable error when the catalogue cannot be loaded, then recovers', async () => {
    const user = userEvent.setup()
    catalogue.mockRejectedValueOnce(new Error('offline'))
    savePackageSelection({ planId: 'limes130', simOption: 'physical', inCart: true })
    renderCart()
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load your cart")
    expect(screen.queryByText('All subscriptions')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByTestId('due-today')).toHaveTextContent('R193')
  })

  it('never saves a draft: the server quote is taken at details and checkout', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'physical', inCart: true })
    renderCart()
    expect(await screen.findByTestId('due-today')).toHaveTextContent('R193')
    expect(draft).not.toHaveBeenCalled()
  })
})
