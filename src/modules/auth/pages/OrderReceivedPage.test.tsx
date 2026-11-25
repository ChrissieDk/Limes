import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import OrderReceivedPage from './OrderReceivedPage'
import { userService } from '../services/userService'
import type { User } from '../../../types'

vi.mock('../components/Navbar', () => ({ default: () => <nav /> }))
vi.mock('../components/Footer', () => ({ default: () => <footer /> }))
vi.mock('../services/userService', () => ({ userService: { getCurrentUser: vi.fn() } }))

const getCurrentUser = vi.mocked(userService.getCurrentUser)

function renderPage() {
  render(
    <MemoryRouter>
      <OrderReceivedPage />
    </MemoryRouter>,
  )
}

describe('OrderReceivedPage', () => {
  beforeEach(() => vi.resetAllMocks())

  it('shows the pending state, without a dashboard link, while there is no SIM', async () => {
    getCurrentUser.mockResolvedValue({ msisdns: [] } as unknown as User)
    renderPage()
    expect(await screen.findByRole('heading', { name: "We've got your order" })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Go to dashboard' })).not.toBeInTheDocument()
  })

  it('links to the dashboard once a SIM is provisioned', async () => {
    getCurrentUser.mockResolvedValue({ msisdns: [{ msisdn: '27820000000' }] } as unknown as User)
    renderPage()
    expect(await screen.findByRole('link', { name: 'Go to dashboard' })).toHaveAttribute('href', '/dashboard')
  })

  it('stays on the pending state when the user lookup fails', async () => {
    getCurrentUser.mockRejectedValue(new Error('boom'))
    renderPage()
    expect(await screen.findByRole('heading', { name: "We've got your order" })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Go to dashboard' })).not.toBeInTheDocument()
  })
})
