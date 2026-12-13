import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import ProvisionedUserRoute from './ProvisionedUserRoute'
import { userService } from '../services/userService'
import { invalidateSharedCurrentUser } from '../services/currentUser'
import { clearPackageSelection, savePackageSelection } from '../flow/packageSelectionStore'
import type { User } from '../../../types'

vi.mock('../services/userService', () => ({ userService: { getCurrentUser: vi.fn() } }))

const getCurrentUser = vi.mocked(userService.getCurrentUser)

function renderGuard() {
  const router = createMemoryRouter(
    [
      {
        path: '/dashboard',
        element: (
          <ProvisionedUserRoute>
            <div>Dashboard page</div>
          </ProvisionedUserRoute>
        ),
      },
      { path: '/subscriptions', element: <div>All subscriptions</div> },
      { path: '/order-received', element: <div>Order received page</div> },
    ],
    { initialEntries: ['/dashboard'] },
  )
  render(<RouterProvider router={router} />)
}

describe('ProvisionedUserRoute', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    invalidateSharedCurrentUser()
    sessionStorage.clear()
    clearPackageSelection()
  })

  it('opens the dashboard for a user with a provisioned SIM', async () => {
    getCurrentUser.mockResolvedValue({ msisdns: [{ msisdn: '27820000000' }] } as unknown as User)
    renderGuard()
    expect(await screen.findByText('Dashboard page')).toBeInTheDocument()
  })

  it('sends an unprovisioned user who has been through checkout to order-received', async () => {
    getCurrentUser.mockResolvedValue({ msisdns: [] } as unknown as User)
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    renderGuard()
    expect(await screen.findByText('Order received page')).toBeInTheDocument()
  })

  it('sends an unprovisioned user with nothing selected to the plans page', async () => {
    getCurrentUser.mockResolvedValue({ msisdns: [] } as unknown as User)
    renderGuard()
    expect(await screen.findByText('All subscriptions')).toBeInTheDocument()
  })

  it('falls back the same way when the user lookup fails', async () => {
    getCurrentUser.mockRejectedValue(new Error('boom'))
    savePackageSelection({ planId: 'limes130', simOption: 'esim' })
    renderGuard()
    expect(await screen.findByText('Order received page')).toBeInTheDocument()
  })
})
