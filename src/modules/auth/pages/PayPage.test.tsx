import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryRouter, RouterProvider } from 'react-router'
import PayPage from './PayPage'
import { apiClient } from '../../../config/api'
import { paymentService } from '../../payment/services/paymentService'
import { clearSignupOrder, getSignupOrder, saveSignupOrder, type SignupOrder } from '../flow/signupOrderStore'
import { clearPackageSelection, getPackageSelection, savePackageSelection } from '../flow/packageSelectionStore'
import { TEST_CATALOGUE } from '../../../test/publicCatalogue'

vi.mock('../components/Navbar', () => ({ default: () => <nav /> }))
vi.mock('../components/Footer', () => ({ default: () => <footer /> }))
vi.mock('../../../config/api', () => ({ apiClient: { post: vi.fn() }, API_BASE_URL: '/api' }))
vi.mock('../../payment/services/paymentService', () => ({ paymentService: { verifyPayment: vi.fn() } }))
vi.mock('../../catalog/services/publicPlans', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../catalog/services/publicPlans')>()
  return { ...actual, loadPublicPlanCatalogue: vi.fn(async () => TEST_CATALOGUE) }
})

const post = vi.mocked(apiClient.post)
const verify = vi.mocked(paymentService.verifyPayment)
const resumeTransaction = vi.fn()

/** Stands in for the Paystack popup script loaded by the page. */
class FakePaystackPop {
  resumeTransaction = resumeTransaction
}

const order: SignupOrder = {
  orderId: 'order-1',
  planId: 'limes130',
  simType: 'esim',
  planPriceCents: 9900,
  simPriceCents: 2900,
  deliveryFeeCents: 0,
  discountPercent: 0,
  totalCents: 12800,
  priceChanged: false,
}

const initResponse = {
  data: {
    success: true,
    message: 'ok',
    data: { authorization_url: 'https://paystack.test/x', access_code: 'AC-1', reference: 'REF-1' },
  },
}

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/pay', element: <PayPage /> },
      { path: '/subscriptions', element: <div>All subscriptions</div> },
      { path: '/order-received', element: <div>Order received page</div> },
    ],
    { initialEntries: ['/pay'] },
  )
  render(<RouterProvider router={router} />)
}

describe('PayPage', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearSignupOrder()
    clearPackageSelection()
    post.mockReset().mockResolvedValue(initResponse)
    verify.mockReset().mockResolvedValue({ success: true, message: 'ok' })
    resumeTransaction.mockReset()
    vi.stubGlobal('PaystackPop', FakePaystackPop)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('redirects to the plan list when there is no claimed order', async () => {
    renderPage()
    expect(await screen.findByText('All subscriptions')).toBeInTheDocument()
  })

  it('shows the plan, the order total and a Pay button for that amount', async () => {
    saveSignupOrder(order)
    renderPage()
    expect(await screen.findByText('Limes130')).toBeInTheDocument()
    expect(screen.getByTestId('pay-total')).toHaveTextContent('R128')
    expect(screen.getByRole('button', { name: 'Pay R128' })).toBeEnabled()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('tells the customer when the price changed at claim, with the new total', async () => {
    saveSignupOrder({ ...order, priceChanged: true })
    renderPage()
    expect(await screen.findByRole('status')).toHaveTextContent('Your new total is R128.')
  })

  it('starts payment for the order and opens the Paystack popup with the access code', async () => {
    const user = userEvent.setup()
    saveSignupOrder(order)
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Pay R128' }))
    expect(post).toHaveBeenCalledWith('/signup/orders/order-1/payment', {})
    expect(resumeTransaction).toHaveBeenCalledWith('AC-1', expect.objectContaining({ onSuccess: expect.any(Function) }))
  })

  it('confirms the payment, clears the signup and goes to order received', async () => {
    const user = userEvent.setup()
    saveSignupOrder(order)
    savePackageSelection({ planId: 'limes130', simOption: 'esim' })
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Pay R128' }))

    const options = resumeTransaction.mock.calls[0][1] as { onSuccess: (t: Record<string, unknown>) => void }
    await act(async () => options.onSuccess({ reference: 'REF-1' }))

    expect(verify).toHaveBeenCalledWith({ reference: 'REF-1' })
    expect(await screen.findByText('Order received page')).toBeInTheDocument()
    expect(getSignupOrder()).toBeNull()
    expect(getPackageSelection()).toBeNull()
  })

  it('keeps the customer on the page when confirmation fails, and lets them check again', async () => {
    const user = userEvent.setup()
    saveSignupOrder(order)
    verify.mockRejectedValueOnce(new Error('network'))
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Pay R128' }))

    const options = resumeTransaction.mock.calls[0][1] as { onSuccess: (t: Record<string, unknown>) => void }
    await act(async () => options.onSuccess({ reference: 'REF-1' }))

    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't confirm your payment yet")
    expect(getSignupOrder()).not.toBeNull()

    await user.click(screen.getByRole('button', { name: 'Check payment' }))
    expect(verify).toHaveBeenLastCalledWith({ reference: 'REF-1' })
    expect(await screen.findByText('Order received page')).toBeInTheDocument()
  })

  it('explains a cancelled popup and leaves the order payable', async () => {
    const user = userEvent.setup()
    saveSignupOrder(order)
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Pay R128' }))

    const options = resumeTransaction.mock.calls[0][1] as { onCancel: () => void }
    act(() => options.onCancel())

    expect(await screen.findByRole('alert')).toHaveTextContent('Payment was cancelled')
    expect(screen.getByRole('button', { name: 'Pay R128' })).toBeEnabled()
    expect(verify).not.toHaveBeenCalled()
  })

  it('shows the server message when payment cannot be started', async () => {
    const user = userEvent.setup()
    saveSignupOrder(order)
    post.mockRejectedValue(
      Object.assign(new Error('HTTP 502'), {
        isAxiosError: true,
        response: { status: 502, data: { message: 'Payment could not be started. Try again.' } },
      }),
    )
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Pay R128' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Payment could not be started. Try again.')
    expect(resumeTransaction).not.toHaveBeenCalled()
  })
})
