import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { useDashboardData } from './useDashboardData'
import { subscriptionService } from '../../subscription/services/subscriptionService'

vi.mock('../services/currentUser', () => ({
  getSharedCurrentUser: vi.fn().mockResolvedValue({
    ricaComplete: true,
    msisdns: [{ msisdn: '27644088012', productId: '7029225P', hasActiveSubscription: true }],
  }),
}))
vi.mock('../../payment/services/paymentService', () => ({
  paymentService: {
    getAllSubscriptions: vi.fn().mockResolvedValue({ subscriptions: [] }),
    getTransactionHistory: vi.fn().mockResolvedValue([]),
  },
}))
vi.mock('../../crm/services/crmService', () => ({
  crmService: { getAccountCustomer: vi.fn().mockResolvedValue(null) },
}))
vi.mock('../../subscription/services/subscriptionService', () => ({
  subscriptionService: {
    checkSimActive: vi.fn(),
    getBalances: vi.fn().mockResolvedValue({ balances: [] }),
    activateSubscriber: vi.fn().mockResolvedValue({}),
  },
}))

const status = (isActive: boolean, hasPendingOrders: boolean) => ({
  msisdn: '27644088012',
  isActive,
  hasPendingOrders,
  hasPendingDynamicServices: false,
  message: '',
})

describe('useDashboardData line setup', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.mocked(subscriptionService.activateSubscriber).mockClear()
    localStorage.clear()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows a line still activating without asking the API to deliver yet', async () => {
    vi.mocked(subscriptionService.checkSimActive).mockResolvedValue(status(false, true))
    const { result } = renderHook(() => useDashboardData(0))

    await waitFor(() => expect(result.current.lineSetup['27644088012']).toBe('activating'))
    expect(subscriptionService.activateSubscriber).not.toHaveBeenCalled()
  })

  it('asks the API to deliver as soon as a waiting line is active, then at most once a minute', async () => {
    vi.mocked(subscriptionService.checkSimActive).mockResolvedValue(status(true, true))
    const { result } = renderHook(() => useDashboardData(0))

    await waitFor(() => expect(result.current.lineSetup['27644088012']).toBe('adding-plan'))
    await waitFor(() => expect(subscriptionService.activateSubscriber).toHaveBeenCalledWith('27644088012'))
    expect(subscriptionService.activateSubscriber).toHaveBeenCalledTimes(1)

    // Its answer triggers a poll at once, and the 15 s polls go on: no second request within the minute.
    await act(() => vi.advanceTimersByTimeAsync(30_000))
    expect(subscriptionService.activateSubscriber).toHaveBeenCalledTimes(1)

    await act(() => vi.advanceTimersByTimeAsync(45_000))
    expect(subscriptionService.activateSubscriber).toHaveBeenCalledTimes(2)
  })

  it('keeps the overdue clock across a reload', async () => {
    localStorage.setItem('limes:line-waiting-since', JSON.stringify({ '27644088012': Date.now() - 11 * 60_000 }))
    vi.mocked(subscriptionService.checkSimActive).mockResolvedValue(status(true, true))
    const { result } = renderHook(() => useDashboardData(0))

    await waitFor(() => expect(result.current.lineSetup['27644088012']).toBe('overdue'))
    expect(subscriptionService.activateSubscriber).not.toHaveBeenCalled()
  })

  it('forgets the clock once the plan has arrived', async () => {
    vi.mocked(subscriptionService.checkSimActive).mockResolvedValue(status(true, true))
    const { result } = renderHook(() => useDashboardData(0))
    await waitFor(() => expect(localStorage.getItem('limes:line-waiting-since')).toContain('27644088012'))

    vi.mocked(subscriptionService.checkSimActive).mockResolvedValue(status(true, false))
    await act(() => vi.advanceTimersByTimeAsync(15_000))
    await waitFor(() => expect(result.current.lineSetup['27644088012']).toBeUndefined())
    expect(localStorage.getItem('limes:line-waiting-since')).toBeNull()
  })

  it('clears the setup once the plan has arrived', async () => {
    vi.mocked(subscriptionService.checkSimActive).mockResolvedValue(status(true, true))
    const { result } = renderHook(() => useDashboardData(0))
    await waitFor(() => expect(result.current.lineSetup['27644088012']).toBe('adding-plan'))

    vi.mocked(subscriptionService.checkSimActive).mockResolvedValue(status(true, false))
    await act(() => vi.advanceTimersByTimeAsync(15_000))
    await waitFor(() => expect(result.current.lineSetup['27644088012']).toBeUndefined())
  })
})
