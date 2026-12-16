import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import TextField from './TextField'

const HINT = 'This number is your current contact number, used for record-keeping purposes. It is not your Limes account number.'

function renderField() {
  return render(
    <div>
      <TextField variant="dark" label="Contact phone" hint={HINT} />
      <button type="button">Elsewhere</button>
    </div>,
  )
}

describe('InfoTooltip on a TextField', () => {
  it('a tap opens the explanation and a second tap closes it, without focusing the field', async () => {
    const user = userEvent.setup()
    renderField()
    const icon = screen.getByRole('button', { name: 'More information about Contact phone' })
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    await user.pointer({ keys: '[TouchA]', target: icon })
    expect(screen.getByRole('tooltip')).toHaveTextContent(HINT)
    expect(icon).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('textbox')).not.toHaveFocus()

    await user.pointer({ keys: '[TouchA]', target: icon })
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('closes on a tap elsewhere and on Escape', async () => {
    const user = userEvent.setup()
    renderField()
    const icon = screen.getByRole('button', { name: 'More information about Contact phone' })

    await user.click(icon)
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    await user.click(icon)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('opens from the keyboard and on mouse hover', async () => {
    const user = userEvent.setup()
    renderField()
    const icon = screen.getByRole('button', { name: 'More information about Contact phone' })

    icon.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('tooltip')).toBeInTheDocument()
    await user.keyboard('{Escape}')

    fireEvent.pointerEnter(icon, { pointerType: 'mouse' })
    expect(screen.getByRole('tooltip')).toBeInTheDocument()
    fireEvent.pointerLeave(icon, { pointerType: 'mouse' })
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('shows no icon when the field has no hint', () => {
    render(<TextField variant="dark" label="Email" />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
