import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LineSetupCard from './LineSetupCard'

describe('LineSetupCard', () => {
  it('shows the SIM as in progress while it is being activated, with no retry', () => {
    render(<LineSetupCard stage="activating" retrying={false} onRetry={() => {}} />)
    expect(screen.getByText('Payment received')).toHaveTextContent('(done)')
    expect(screen.getByText('Activating your SIM').closest('li')).toHaveAttribute('aria-current', 'step')
    expect(screen.getByRole('status')).toHaveTextContent(/being activated/)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('marks the SIM done while the plan is being added, with no retry', () => {
    render(<LineSetupCard stage="adding-plan" retrying={false} onRetry={() => {}} />)
    expect(screen.getByText('Activating your SIM')).toHaveTextContent('(done)')
    expect(screen.getByText('Adding your plan').closest('li')).toHaveAttribute('aria-current', 'step')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('offers a retry only once the plan is overdue', async () => {
    const onRetry = vi.fn()
    const user = userEvent.setup()
    render(<LineSetupCard stage="overdue" retrying={false} onRetry={onRetry} />)
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('disables the retry while it runs', () => {
    render(<LineSetupCard stage="overdue" retrying onRetry={() => {}} />)
    expect(screen.getByRole('button', { name: 'Try again' })).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent(/up to 30 seconds/)
  })
})
