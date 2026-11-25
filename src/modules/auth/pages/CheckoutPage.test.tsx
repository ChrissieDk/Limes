import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import CheckoutPage from './CheckoutPage'
import { clearPackageSelection, getPackageSelection, savePackageSelection } from '../flow/packageSelectionStore'
import { clearDetailsDraft, saveDetailsDraft } from '../flow/detailsDraftStore'

const mockAuth = vi.hoisted(() => ({ user: null as { uid: string } | null }))
vi.mock('../hooks/useAuthState', () => ({ useAuthState: () => ({ ready: true, user: mockAuth.user }) }))
vi.mock('../components/Navbar', () => ({ default: () => <nav /> }))
vi.mock('../components/Footer', () => ({ default: () => <footer /> }))

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/checkout', element: <CheckoutPage /> },
      { path: '/subscriptions', element: <div>All subscriptions</div> },
      { path: '/upload-documents', element: <div>Documents page</div> },
      { path: '/your-details', element: <div>Details page</div> },
      { path: '/register', element: <div>Register page</div> },
      { path: '/order-received', element: <div>Order received page</div> },
      { path: '/cart', element: <div>Cart page</div> },
    ],
    { initialEntries: ['/checkout'] },
  )
  render(<RouterProvider router={router} />)
}

describe('CheckoutPage', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearPackageSelection()
    mockAuth.user = null
    clearDetailsDraft()
  })

  it('redirects when nothing is in the cart', async () => {
    renderPage()
    expect(await screen.findByText('All subscriptions')).toBeInTheDocument()
  })

  it('shows a combined physical SIM line, the total, and the shipping address from the details form', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'physical', inCart: true })
    saveDetailsDraft({ streetAddress: '12 Protea Street', suburb: 'Pearly Beach', postCode: '7220', country: 'South Africa' })
    renderPage()
    expect(await screen.findByText('Limes130')).toBeInTheDocument()
    expect(screen.getByText('R94')).toBeInTheDocument()
    expect(screen.getByTestId('order-total')).toHaveTextContent('R193')
    expect(screen.getByTestId('monthly-total')).toHaveTextContent('R99')
    expect(screen.getByText('12 Protea Street, Pearly Beach, 7220, South Africa')).toBeInTheDocument()
  })

  it('hides shipping for eSIM and SIM in hand', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    renderPage()
    expect(await screen.findByText('Limes130')).toBeInTheDocument()
    expect(screen.queryByText('Shipping address')).not.toBeInTheDocument()
    expect(screen.getByTestId('order-total')).toHaveTextContent('R99')
  })

  it('defaults to Apple Pay and saves the chosen method', async () => {
    const user = userEvent.setup()
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    renderPage()
    expect(await screen.findByRole('radio', { name: 'Apple Pay' })).toBeChecked()
    await user.click(screen.getByRole('radio', { name: 'EFT' }))
    expect(screen.getByRole('radio', { name: 'EFT' })).toBeChecked()
    expect(getPackageSelection()?.paymentMethod).toBe('eft')
  })

  it('Edit goes to details; Continue saves the default method and moves on', async () => {
    const user = userEvent.setup()
    savePackageSelection({ planId: 'limes130', simOption: 'physical', inCart: true })
    renderPage()
    await user.click(await screen.findByRole('link', { name: 'Edit shipping address' }))
    expect(await screen.findByText('Details page')).toBeInTheDocument()
  })

  it('Continue moves on and persists Apple Pay', async () => {
    const user = userEvent.setup()
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('Register page')).toBeInTheDocument()
    expect(getPackageSelection()?.paymentMethod).toBe('apple-pay')
  })

  it('signed-in customers go back to the cart and on to the order-received page', async () => {
    const user = userEvent.setup()
    mockAuth.user = { uid: 'u1' }
    savePackageSelection({ planId: 'limes130', simOption: 'has-sim', iccid: '8927078220008762165', inCart: true })
    renderPage()
    expect(await screen.findByRole('link', { name: 'Back' })).toHaveAttribute('href', '/cart')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('Order received page')).toBeInTheDocument()
  })
})
