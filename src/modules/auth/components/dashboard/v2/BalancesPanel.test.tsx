import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import BalancesPanel from './BalancesPanel'
import type { SimCard } from '../dashboardTypes'
import type { Balance } from '../../../../../types'

const airtime: Balance = {
  balanceDefinitionId: '6',
  balanceName: 'GPA',
  initialValue: '1111.11',
  value: '1111.11',
  formatted: 'Airtime: R1111.11',
  grouping: 'gpa',
  rewards: 'false',
  definitionName: 'Airtime',
  definitionCode: 'GPA_CREDIT',
  progress: 0,
  displayOrder: 1.2,
  formattedParts: {
    value: '1111.11',
    initialValue: '1111.11',
    formatted: 'Airtime: R1111.11',
    remainingPercent: 100,
    progressPercent: 0,
    remaining: '1111.11 of 1111.11',
    prepend: 'Airtime: R',
    used: 0,
    symbol: 'R',
  },
}

const sim: SimCard = {
  id: 'sim-1',
  name: 'Sim 1',
  phoneNumber: '27644049655',
  isActive: true,
  hasVoiceTopUp: true,
  plan: { mobileData: '2GB', airtime: 'R30', messaging: '10', phone: '100' },
  balances: [airtime],
}

describe('BalancesPanel details modal', () => {
  it('keeps the modal closed until a tile button is pressed', () => {
    render(<BalancesPanel sim={sim} onBuy={() => {}} />)
    expect(screen.getByRole('button', { name: 'Airtime details' })).toHaveAttribute('aria-haspopup', 'dialog')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens a modal with remaining, progress and used for that balance', async () => {
    const user = userEvent.setup()
    render(<BalancesPanel sim={sim} onBuy={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Airtime details' }))

    const dialog = screen.getByRole('dialog', { name: 'Airtime' })
    expect(within(dialog).getByText('R1111.11')).toBeInTheDocument()
    expect(within(dialog).getByText('R1111.11 of R1111.11')).toBeInTheDocument()
    expect(within(dialog).getByRole('progressbar', { name: 'Airtime remaining' })).toHaveAttribute('aria-valuenow', '100')
    expect(within(dialog).getByText('R0 of R1111.11')).toBeInTheDocument()
    expect(within(dialog).getByText('100%')).toBeInTheDocument()
  })

  it('closes with the close button, Escape and the backdrop, returning focus to the tile button', async () => {
    const user = userEvent.setup()
    const { container } = render(<BalancesPanel sim={sim} onBuy={() => {}} />)
    const opener = screen.getByRole('button', { name: 'Airtime details' })

    await user.click(opener)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()

    await user.click(opener)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(opener)
    await user.click(container.querySelector('[aria-hidden].absolute') as HTMLElement)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('says so when a balance has no live data behind it', async () => {
    const user = userEvent.setup()
    render(<BalancesPanel sim={sim} onBuy={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'SMS details' }))
    expect(within(screen.getByRole('dialog', { name: 'SMS' })).getByText(/isn.t available yet/)).toBeInTheDocument()
  })

  it('shows no zero values while the line is being set up', () => {
    render(<BalancesPanel sim={{ ...sim, balances: [] }} onBuy={() => {}} settingUp />)
    expect(screen.getAllByText('On its way')).toHaveLength(5)
    expect(screen.queryByText('R30')).not.toBeInTheDocument()
    expect(screen.getByText(/will show here once it's on your SIM/)).toBeInTheDocument()
  })

  it('does not double up units that the value already carries', async () => {
    const user = userEvent.setup()
    const data: Balance = {
      ...airtime,
      grouping: 'data',
      definitionCode: 'DATA',
      definitionName: 'Data',
      formattedParts: { ...airtime.formattedParts, value: '8.2GB', initialValue: '10GB', symbol: '', used: 1.8, progressPercent: 18, remainingPercent: 82 },
    }
    render(<BalancesPanel sim={{ ...sim, balances: [data] }} onBuy={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Mobile data details' }))
    expect(screen.getByText('8.2GB of 10GB')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Mobile data remaining' })).toHaveAttribute('aria-valuenow', '82')
  })

  it('shows untouched data as "0 MB of 20 GB", and GB once usage passes 1 GB', async () => {
    const user = userEvent.setup()
    const data = (value: string): Balance => ({
      ...airtime,
      grouping: 'data',
      definitionCode: 'DATA',
      definitionName: 'Data',
      formattedParts: { ...airtime.formattedParts, value, initialValue: '20 GB', symbol: 'GB', append: ' GB', used: 0 },
    })
    const { rerender } = render(<BalancesPanel sim={{ ...sim, balances: [data('20 GB')] }} onBuy={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Mobile data details' }))
    expect(screen.getByText('0 MB of 20 GB')).toBeInTheDocument()
    expect(screen.queryByText(/GB0/)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Close' }))
    rerender(<BalancesPanel sim={{ ...sim, balances: [data('18.5 GB')] }} onBuy={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Mobile data details' }))
    expect(screen.getByText('1.5 GB of 20 GB')).toBeInTheDocument()
  })
})
