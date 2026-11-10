import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import Navbar from './Navbar'
import { clearPackageSelection, savePackageSelection } from '../flow/packageSelectionStore'

vi.mock('../../../config/firebase', () => ({ auth: {} }))
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth: unknown, cb: (user: null) => void) => {
    cb(null)
    return () => {}
  },
}))

function renderNavbar() {
  render(
    <MemoryRouter>
      <Navbar />
    </MemoryRouter>,
  )
}

describe('Navbar cart icon', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearPackageSelection()
  })

  it('is always shown, with no badge while the cart is empty', () => {
    renderNavbar()
    expect(screen.getByRole('link', { name: 'Cart: empty' })).toHaveAttribute('href', '/cart')
    expect(screen.queryByTestId('cart-badge')).not.toBeInTheDocument()
  })

  it('shows a badge once a plan was added with "create an account later"', () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    renderNavbar()
    expect(screen.getByRole('link', { name: 'Cart: 1 plan' })).toBeInTheDocument()
    expect(screen.getByTestId('cart-badge')).toHaveTextContent('1')
  })

  it('shows no badge for a draft selection that was not added to the cart', () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim' })
    renderNavbar()
    expect(screen.queryByTestId('cart-badge')).not.toBeInTheDocument()
  })
})
