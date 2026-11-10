import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import CartPage from './CartPage'
import { clearPackageSelection, savePackageSelection } from '../flow/packageSelectionStore'

vi.mock('../components/Navbar', () => ({ default: () => <nav /> }))
vi.mock('../components/Footer', () => ({ default: () => <footer /> }))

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
})
