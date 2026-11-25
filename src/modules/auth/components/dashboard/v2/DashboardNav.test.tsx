import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import DashboardNav from './DashboardNav'

function renderNav(path = '/dashboard') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <DashboardNav />
    </MemoryRouter>,
  )
}

describe('DashboardNav', () => {
  it('lists the dashboard links and marks the current page', () => {
    renderNav('/dashboard/delivery-tracking')
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('link', { name: 'Delivery Tracking' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Add a SIM' })).toHaveAttribute('href', '/subscriptions')
  })

  it('keeps the icon links in the bar', () => {
    renderNav()
    expect(screen.getByRole('link', { name: 'Cart' })).toHaveAttribute('href', '/cart')
    expect(screen.getByRole('link', { name: 'Notifications' })).toHaveAttribute('href', '/dashboard/notifications')
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/dashboard/profile')
  })

  it('opens and closes the phone menu from its button', async () => {
    const user = userEvent.setup()
    renderNav()
    const toggle = screen.getByRole('button', { name: 'Open menu' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')

    await user.click(toggle)
    expect(screen.getByRole('button', { name: 'Close menu' })).toHaveAttribute('aria-expanded', 'true')

    await user.click(screen.getByRole('button', { name: 'Close menu' }))
    expect(screen.getByRole('button', { name: 'Open menu' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes the menu on Escape and when a link is chosen', async () => {
    const user = userEvent.setup()
    renderNav()
    await user.click(screen.getByRole('button', { name: 'Open menu' }))
    await user.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'Open menu' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Open menu' }))
    await user.click(screen.getByRole('link', { name: 'Add a SIM' }))
    expect(screen.getByRole('button', { name: 'Open menu' })).toBeInTheDocument()
  })
})
