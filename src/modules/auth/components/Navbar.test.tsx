import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import Navbar from './Navbar'
import { clearPackageSelection, savePackageSelection } from '../flow/packageSelectionStore'

const mockAuth = vi.hoisted(() => ({ user: null as { uid: string } | null, signOut: vi.fn() }))
vi.mock('../../../config/firebase', () => ({ auth: {} }))
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth: unknown, cb: (user: { uid: string } | null) => void) => {
    cb(mockAuth.user)
    return () => {}
  },
  signOut: mockAuth.signOut,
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

describe('Navbar session controls', () => {
  beforeEach(() => {
    mockAuth.user = null
    mockAuth.signOut.mockReset().mockResolvedValue(undefined)
  })

  it('offers Log in and Register to guests, with no Log out', () => {
    renderNavbar()
    expect(screen.getAllByRole('link', { name: 'Log in' }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument()
  })

  it('offers Log out next to Dashboard when signed in, and signs out to /signin', async () => {
    const user = userEvent.setup()
    mockAuth.user = { uid: 'u1' }
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<Navbar />} />
          <Route path="/signin" element={<div>Signin page</div>} />
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getAllByRole('link', { name: 'Dashboard' }).length).toBeGreaterThan(0)
    await user.click(screen.getAllByRole('button', { name: 'Log out' })[0])
    expect(mockAuth.signOut).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('Signin page')).toBeInTheDocument()
  })
})
