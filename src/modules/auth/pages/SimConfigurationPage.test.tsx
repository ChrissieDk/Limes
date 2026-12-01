import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import SimConfigurationPage from './SimConfigurationPage'
import { clearPackageSelection, getPackageSelection } from '../flow/packageSelectionStore'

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

  it('shows the eSIM compatibility sheet first, then Add to cart', async () => {
    const user = userEvent.setup()
    renderAt('/subscriptions/limes35/configure')
    await user.click(await screen.findByRole('radio', { name: /Limes eSIM/i }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    const compat = await screen.findByRole('dialog', { name: /Dial \*#06# to check/ })
    expect(compat).toHaveTextContent('EID number')
    await user.click(screen.getByRole('button', { name: 'Continue with eSIM' }))
    expect(await screen.findByRole('dialog', { name: 'Add to cart?' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: /Dial/ })).not.toBeInTheDocument()
  })

  it('"Get a physical SIM" switches the selection and closes the sheet', async () => {
    const user = userEvent.setup()
    renderAt('/subscriptions/limes35/configure')
    await user.click(await screen.findByRole('radio', { name: /Limes eSIM/i }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.click(await screen.findByRole('button', { name: 'Get a physical SIM' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /I want a physical Limes SIM/i })).toBeChecked()
  })

  it('closing the compatibility sheet keeps eSIM selected and saves nothing', async () => {
    const user = userEvent.setup()
    renderAt('/subscriptions/limes35/configure')
    await user.click(await screen.findByRole('radio', { name: /Limes eSIM/i }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.click(await screen.findByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Limes eSIM/i })).toBeChecked()
    expect(getPackageSelection()).toBeNull()
  })

  it('the "Check device compatibility" link opens the sheet and selects eSIM', async () => {
    const user = userEvent.setup()
    renderAt('/subscriptions/limes35/configure')
    await user.click(await screen.findByRole('button', { name: 'Check device compatibility' }))
    expect(await screen.findByRole('dialog', { name: /Dial/ })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Limes eSIM/i })).toBeChecked()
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
    expect(screen.getByText('R29')).toBeInTheDocument()
    expect(screen.getByText('R94')).toBeInTheDocument()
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
