import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import SimConfigurationPage from './SimConfigurationPage'
import { clearPackageSelection, getPackageSelection, savePackageSelection } from '../flow/packageSelectionStore'
import { userService } from '../services/userService'
import type { SelectedPackage } from '../components/ShippingModal'

const mockAuth = vi.hoisted(() => ({ user: null as { uid: string } | null }))
vi.mock('../hooks/useAuthState', () => ({ useAuthState: () => ({ ready: true, user: mockAuth.user }) }))
vi.mock('../services/userService', () => ({ userService: { getCurrentUser: vi.fn() } }))

const getCurrentUser = vi.mocked(userService.getCurrentUser)

/** Shows the package the configure page handed to the dashboard payment modal. */
function DashboardStub() {
  const selectedPackage = (useLocation().state as { selectedPackage?: SelectedPackage } | null)?.selectedPackage
  return (
    <div>
      Dashboard with {selectedPackage?.name} {selectedPackage?.simStatus} {selectedPackage?.deliveryCents}{' '}
      {selectedPackage?.iccid ?? 'no-iccid'}
    </div>
  )
}

vi.mock('../components/Navbar', () => ({ default: () => <nav /> }))
// The plan catalogue comes from the public endpoint; tests serve a fixed copy.
vi.mock('../../catalog/services/publicPlans', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../catalog/services/publicPlans')>()
  const { TEST_CATALOGUE } = await import('../../../test/publicCatalogue')
  return { ...actual, loadPublicPlanCatalogue: vi.fn(async () => TEST_CATALOGUE) }
})
vi.mock('../components/Footer', () => ({ default: () => <footer /> }))

// The real check calls the API under a Turnstile-backed session; here only the page's reaction to each outcome matters.
vi.mock('../../inventory/stubs/publicSimCheck', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../inventory/stubs/publicSimCheck')>()
  const { SIM_CHECK_MESSAGES } = await import('../../inventory/services/inventoryService')
  return {
    ...actual,
    checkSimPublic: vi.fn(async (iccid: string) =>
      iccid.endsWith('0000')
        ? { ok: false, status: 'RESERVED', message: SIM_CHECK_MESSAGES.RESERVED }
        : {
            ok: true,
            status: 'AVAILABLE',
            record: { simType: 'PHYSICAL', iccid, imsi: '', status: 'AVAILABLE', isAvailable: true },
          },
    ),
  }
})

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/subscriptions/:planId/configure', element: <SimConfigurationPage /> },
      { path: '/subscriptions', element: <div>All subscriptions</div> },
      { path: '/cart', element: <div>Cart page</div> },
      { path: '/register', element: <div>Register page</div> },
      { path: '/signin', element: <div>Signin page</div> },
      { path: '/dashboard', element: <DashboardStub /> },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
  return router
}

describe('SimConfigurationPage', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearPackageSelection()
  })
  afterEach(() => vi.useRealTimers())

  it('shows the plan summary and keeps Continue disabled until an option is chosen', async () => {
    renderAt('/subscriptions/limes130/configure')
    expect(await screen.findByText(/for Limes130/)).toBeInTheDocument()
    expect(screen.getByText('R130 airtime')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  })

  it('redirects unknown plans to /subscriptions', async () => {
    renderAt('/subscriptions/unknown/configure')
    expect(await screen.findByText('All subscriptions')).toBeInTheDocument()
  })

  it('reveals the ICCID field and gates Continue on format', async () => {
    const user = userEvent.setup()
    renderAt('/subscriptions/limes130/configure')
    await user.click(await screen.findByRole('radio', { name: /already have a physical Limes SIM/i }))
    const input = screen.getByLabelText(/ICCID/i)
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
    await user.type(input, '8927078220008762165')
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled()
  })

  it('shows an error for a reserved SIM and does not persist', async () => {
    const user = userEvent.setup()
    renderAt('/subscriptions/limes130/configure')
    await user.click(await screen.findByRole('radio', { name: /already have a physical Limes SIM/i }))
    await user.type(screen.getByLabelText(/ICCID/i), '8927078220008760000')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/already been activated/i)
    expect(getPackageSelection()).toBeNull()
  })

  async function chooseValidHasSim(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('radio', { name: /already have a physical Limes SIM/i }))
    await user.type(screen.getByLabelText(/ICCID/i), '8927078220008762165')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    return screen.findByRole('dialog', { name: 'Add to cart?' })
  }

  it('opens the Add to cart sheet for a valid SIM without saving yet', async () => {
    const user = userEvent.setup()
    renderAt('/subscriptions/limes130/configure')
    const sheet = await chooseValidHasSim(user)
    expect(sheet).toHaveTextContent('Limes130')
    expect(sheet).toHaveTextContent('Monthly subscription')
    expect(getPackageSelection()).toBeNull()
  })

  it('Cancel closes the sheet and saves nothing', async () => {
    const user = userEvent.setup()
    renderAt('/subscriptions/limes130/configure')
    await chooseValidHasSim(user)
    await user.click(screen.getByRole('button', { name: /Cancel/ }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(getPackageSelection()).toBeNull()
  })

  it('Escape closes the sheet', async () => {
    const user = userEvent.setup()
    renderAt('/subscriptions/limes130/configure')
    await chooseValidHasSim(user)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('"Create an account later" adds to the cart and opens the cart page', async () => {
    const user = userEvent.setup()
    renderAt('/subscriptions/limes130/configure')
    await chooseValidHasSim(user)
    await user.click(screen.getByRole('button', { name: 'Create an account later' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await screen.findByText('Cart page')).toBeInTheDocument()
    expect(getPackageSelection()).toEqual({
      planId: 'limes130',
      simOption: 'has-sim',
      iccid: '8927078220008762165',
      inCart: true,
    })
  })

  it('"Create an account" saves the draft and goes to register', async () => {
    const user = userEvent.setup()
    renderAt('/subscriptions/limes130/configure')
    await chooseValidHasSim(user)
    await user.click(screen.getByRole('button', { name: 'Create an account' }))
    expect(await screen.findByText('Register page')).toBeInTheDocument()
    expect(getPackageSelection()).toEqual({ planId: 'limes130', simOption: 'has-sim', iccid: '8927078220008762165' })
  })

  it('"Log in" saves the draft and goes to sign in', async () => {
    const user = userEvent.setup()
    renderAt('/subscriptions/limes130/configure')
    await chooseValidHasSim(user)
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('Signin page')).toBeInTheDocument()
  })

  it('offers only a delivered SIM or a SIM in hand, because eSIM is not available', async () => {
    renderAt('/subscriptions/limes35/configure')
    expect(await screen.findByRole('radio', { name: /I want a physical Limes SIM/i })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /I already have a physical Limes SIM/i })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: /eSIM/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Check device compatibility' })).not.toBeInTheDocument()
  })

  it('does not preselect a stored eSIM choice', async () => {
    savePackageSelection({ planId: 'limes35', simOption: 'esim' })
    renderAt('/subscriptions/limes35/configure')
    expect(await screen.findByRole('radio', { name: /I want a physical Limes SIM/i })).not.toBeChecked()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  })
})

describe('SimConfigurationPage prices and loading', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearPackageSelection()
  })

  it('prices each SIM option from the catalogue fees', async () => {
    renderAt('/subscriptions/limes130/configure')
    expect(await screen.findByText(/for Limes130/)).toBeInTheDocument()
    expect(screen.getByText('R94')).toBeInTheDocument()
    expect(screen.getByText('FREE')).toBeInTheDocument()
  })

  it('shows a retryable error when the plan cannot be loaded, then recovers', async () => {
    const user = userEvent.setup()
    const { loadPublicPlanCatalogue } = await import('../../catalog/services/publicPlans')
    vi.mocked(loadPublicPlanCatalogue).mockRejectedValueOnce(new Error('offline'))
    renderAt('/subscriptions/limes130/configure')
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load your plan")
    expect(screen.queryByText('All subscriptions')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText(/for Limes130/)).toBeInTheDocument()
  })
})

describe('SimConfigurationPage for signed-in customers', () => {
  const line = {
    msisdn: '27612345678',
    hasActiveSubscription: true,
    isAutoRenewing: false,
    subscriptionStatus: 'active',
    nextPaymentDate: '',
    productId: '7027225P',
    amountInCents: 9900,
  }
  const account = { id: '1', externalId: 'x', emailAddress: 'a@b.co', displayName: 'A' }

  beforeEach(() => {
    sessionStorage.clear()
    clearPackageSelection()
    mockAuth.user = { uid: 'u1' }
    getCurrentUser.mockReset().mockResolvedValue({ ...account, ricaComplete: true, msisdns: [line] })
  })
  afterEach(() => {
    mockAuth.user = null
  })

  it('sends a customer with RICA and a line straight to the dashboard payment modal for a delivered SIM', async () => {
    const user = userEvent.setup()
    renderAt('/subscriptions/limes130/configure')
    await user.click(await screen.findByRole('radio', { name: /I want a physical Limes SIM/i }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByText('Dashboard with Limes130 needs-sim 6500 no-iccid')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Add to cart?' })).not.toBeInTheDocument()
    expect(getPackageSelection()).toBeNull()
  })

  it('carries the checked ICCID for a SIM in hand', async () => {
    const user = userEvent.setup()
    renderAt('/subscriptions/limes130/configure')
    await user.click(await screen.findByRole('radio', { name: /I already have a physical Limes SIM/i }))
    await user.type(screen.getByLabelText(/ICCID/), '8927078220008762165')
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByText('Dashboard with Limes130 has-sim 0 8927078220008762165')).toBeInTheDocument()
  })

  it('sends a signed-in customer without RICA to the cart, without offering to create an account or log in', async () => {
    const user = userEvent.setup()
    getCurrentUser.mockResolvedValue({ ...account, ricaComplete: false, msisdns: [] })
    renderAt('/subscriptions/limes130/configure')
    await user.click(await screen.findByRole('radio', { name: /I want a physical Limes SIM/i }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByText('Cart page')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Add to cart?' })).not.toBeInTheDocument()
    expect(getPackageSelection()).toEqual({ planId: 'limes130', simOption: 'physical', inCart: true })
  })

  it('shows the usual choices when the account cannot be read', async () => {
    const user = userEvent.setup()
    getCurrentUser.mockRejectedValue(new Error('offline'))
    renderAt('/subscriptions/limes130/configure')
    await user.click(await screen.findByRole('radio', { name: /I want a physical Limes SIM/i }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByRole('dialog', { name: 'Add to cart?' })).toBeInTheDocument()
  })

  it('does not look up the account for a signed-out visitor', async () => {
    const user = userEvent.setup()
    mockAuth.user = null
    renderAt('/subscriptions/limes130/configure')
    await user.click(await screen.findByRole('radio', { name: /I want a physical Limes SIM/i }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByRole('dialog', { name: 'Add to cart?' })).toBeInTheDocument()
    expect(getCurrentUser).not.toHaveBeenCalled()
  })
})
