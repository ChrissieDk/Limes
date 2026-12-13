import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import WhyChoose from './WhyChoose'
import { clearCustomPlan, getCustomPlan } from '../flow/customPlanStore'

function renderBuilder() {
  const router = createMemoryRouter(
    [
      { path: '/subscriptions', element: <WhyChoose sectionId="build" /> },
      { path: '/subscriptions/:planId/configure', element: <div>Configure page</div> },
    ],
    { initialEntries: ['/subscriptions'] },
  )
  render(<RouterProvider router={router} />)
}

describe('WhyChoose (build your own plan)', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearCustomPlan()
  })

  it('Buy now saves the built plan and enters the same configure step as fixed plans', async () => {
    renderBuilder()
    fireEvent.click(screen.getByRole('button', { name: 'Buy now' }))
    expect(await screen.findByText('Configure page')).toBeInTheDocument()
    expect(getCustomPlan()).toEqual({ data: 100, airtime: 30, sms: 10, voice: 10, whatsapp: 10 })
  })

  it('accepts typed amounts and picks MB or GB from the number', async () => {
    renderBuilder()
    const type = (label: RegExp, value: string) => {
      const input = screen.getByLabelText(label)
      fireEvent.change(input, { target: { value } })
      fireEvent.blur(input)
      return input
    }
    expect(type(/^Mobile data amount/, '2')).toHaveValue('2')
    expect(screen.getByLabelText(/^Mobile data amount in GB/)).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Mobile data unit' })).not.toBeInTheDocument()
    expect(type(/^WhatsApp amount/, '500')).toHaveValue('500')
    expect(screen.getByLabelText(/^WhatsApp amount in MB/)).toBeInTheDocument()
    expect(type(/^Airtime amount/, '100')).toHaveValue('R100')
    expect(type(/^Voice min amount/, '100')).toHaveValue('100')
    fireEvent.click(screen.getByRole('button', { name: 'Buy now' }))
    expect(await screen.findByText('Configure page')).toBeInTheDocument()
    // Sheet monthly bundle prices: 2GB R85, 100 any-net min R52; WhatsApp keeps its own 500MB R30.
    expect(getCustomPlan()).toMatchObject({ data: 85, whatsapp: 30, airtime: 100, voice: 52 })
  })

  it('keeps the previous value when the input is not understood', () => {
    renderBuilder()
    const input = screen.getByLabelText(/Mobile data amount/)
    const before = (input as HTMLInputElement).value
    fireEvent.change(input, { target: { value: 'lots' } })
    fireEvent.blur(input)
    expect(input).toHaveValue(before)
  })
})
