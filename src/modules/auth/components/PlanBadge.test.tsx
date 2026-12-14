import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import PlanBadge from './PlanBadge'

describe('PlanBadge', () => {
  it.each([
    ['Hot deal', 'pink'],
    ['Best value', 'lime'],
    ['10% off', 'pink'],
  ] as const)('scrolls "%s" on a pill-shaped marquee', (label, tone) => {
    const { container } = render(<PlanBadge label={label} tone={tone} />)

    expect(screen.getByTitle(label)).toHaveClass('rounded-full')
    expect(screen.getByText(label, { selector: '.sr-only' })).toBeInTheDocument()
    expect(container.querySelector('.animate-marquee-left')).not.toBeNull()
  })
})
