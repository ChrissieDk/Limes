import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import PlanBadge from './PlanBadge'

describe('PlanBadge', () => {
  it.each([
    ['Best value', 'lime'],
    ['Popular', 'pink'],
  ] as const)('shows "%s" as static text with squarer corners, never a marquee', (label, tone) => {
    const { container } = render(<PlanBadge label={label} tone={tone} />)

    expect(screen.getByText(label)).toHaveClass('rounded-md', 'truncate')
    expect(container.querySelector('.animate-marquee-left')).toBeNull()
  })

  it('scrolls a "% off" tag on a pill-shaped marquee', () => {
    const { container } = render(<PlanBadge label="10% off" tone="pink" />)

    expect(screen.getByTitle('10% off')).toHaveClass('rounded-full')
    expect(container.querySelector('.animate-marquee-left')).not.toBeNull()
  })
})
