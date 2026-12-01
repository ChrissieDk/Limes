import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import SubscriptionPlans from './SubscriptionPlans'
import { loadPublicPlanCatalogue } from '../../catalog/services/publicPlans'
import { TEST_CATALOGUE } from '../../../test/publicCatalogue'

vi.mock('../../catalog/services/publicPlans', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../catalog/services/publicPlans')>()
  return { ...actual, loadPublicPlanCatalogue: vi.fn(async () => TEST_CATALOGUE) }
})

const load = vi.mocked(loadPublicPlanCatalogue)

function renderPlans() {
  render(
    <MemoryRouter>
      <SubscriptionPlans />
    </MemoryRouter>,
  )
}

describe('SubscriptionPlans', () => {
  it('lists each plan from the catalogue with a link to configure it', async () => {
    renderPlans()
    expect(await screen.findByRole('heading', { name: 'Limes130' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Buy for R99' })).toHaveAttribute('href', '/subscriptions/limes130/configure')
    expect(screen.getByRole('link', { name: 'Buy for R29' })).toHaveAttribute('href', '/subscriptions/limes35/configure')
  })

  it('shows a loading message first', () => {
    renderPlans()
    expect(screen.getByRole('status')).toHaveTextContent('Loading subscriptions')
  })

  it('offers a retry when the catalogue cannot be loaded', async () => {
    const user = userEvent.setup()
    load.mockRejectedValueOnce(new Error('offline'))
    renderPlans()
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load our subscriptions")

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Limes130' })).toBeInTheDocument()
  })
})
