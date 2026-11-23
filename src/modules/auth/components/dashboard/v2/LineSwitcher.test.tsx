import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import LineSwitcher from './LineSwitcher'
import type { SimCard } from '../dashboardTypes'

const plan = { mobileData: '', airtime: '', messaging: '', phone: '' }
const sims: SimCard[] = Array.from({ length: 15 }, (_, i) => ({
  id: `id-${i}`,
  name: `Sim ${i + 1}`,
  phoneNumber: `2764404${String(1000 + i)}`,
  isActive: true,
  hasVoiceTopUp: false,
  plan,
}))

function openList(onSelect = vi.fn()) {
  render(<LineSwitcher sims={sims} currentIndex={0} onSelect={onSelect} />)
  fireEvent.click(screen.getByRole('button', { name: 'Manage lines' }))
  return onSelect
}

describe('LineSwitcher', () => {
  it('limits list height and makes it scrollable', () => {
    openList()
    const list = screen.getByRole('listbox', { name: 'Your lines' })
    expect(list.className).toContain('max-h-72')
    expect(list.className).toContain('overflow-y-auto')
    expect(screen.getAllByRole('option')).toHaveLength(15)
  })

  it('filters by SIM name', () => {
    openList()
    fireEvent.change(screen.getByLabelText('Search lines'), { target: { value: 'sim 12' } })
    expect(screen.getAllByRole('option')).toHaveLength(1)
  })

  it('filters by phone number ignoring spaces', () => {
    openList()
    fireEvent.change(screen.getByLabelText('Search lines'), { target: { value: '064 404 1003' } })
    expect(screen.getAllByRole('option')).toHaveLength(1)
  })

  it('shows an empty state when nothing matches', () => {
    openList()
    fireEvent.change(screen.getByLabelText('Search lines'), { target: { value: 'zzz' } })
    expect(screen.queryAllByRole('option')).toHaveLength(0)
    expect(screen.getByRole('status')).toHaveTextContent('No lines match')
  })

  it('selects with the original index when filtered', () => {
    const onSelect = openList()
    fireEvent.change(screen.getByLabelText('Search lines'), { target: { value: 'Sim 12' } })
    fireEvent.click(screen.getByRole('option').querySelector('button')!)
    expect(onSelect).toHaveBeenCalledWith(11)
  })

  it('closes on Escape', () => {
    openList()
    fireEvent.keyDown(screen.getByLabelText('Search lines'), { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
  })
})
