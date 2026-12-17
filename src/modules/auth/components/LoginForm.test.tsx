import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import LoginForm from './LoginForm'

const mocks = vi.hoisted(() => ({
  start: vi.fn(),
  useSocialAuth: vi.fn(),
  social: { pendingProvider: null as string | null, error: null as string | null },
}))

vi.mock('../hooks/useSocialAuth', () => ({
  useSocialAuth: (...args: unknown[]) => {
    mocks.useSocialAuth(...args)
    return { start: mocks.start, ...mocks.social }
  },
}))
vi.mock('../services/firebaseAuthService', () => ({ firebaseAuthService: { signInWithEmailPassword: vi.fn() } }))
vi.mock('../flow/postAuth', () => ({ postAuthDestination: vi.fn() }))

function renderForm() {
  return render(
    <MemoryRouter>
      <LoginForm />
    </MemoryRouter>,
  )
}

describe('LoginForm social sign-in', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.social.pendingProvider = null
    mocks.social.error = null
  })

  it('lets a returning Google customer log in', () => {
    renderForm()

    fireEvent.click(screen.getByRole('button', { name: /google/i }))

    expect(mocks.useSocialAuth).toHaveBeenCalledWith('signIn')
    expect(mocks.start).toHaveBeenCalledWith('google')
  })

  it('disables both buttons while a popup is open and shows a social error', () => {
    mocks.social.pendingProvider = 'google'
    mocks.social.error = 'We could not sign you in. Please try again.'
    renderForm()

    expect(screen.getByRole('button', { name: /google/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /facebook/i })).toBeDisabled()
    expect(screen.getByRole('alert')).toHaveTextContent('We could not sign you in.')
  })
})
