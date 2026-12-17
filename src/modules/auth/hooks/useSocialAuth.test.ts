import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useSocialAuth } from './useSocialAuth'

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  signOut: vi.fn(),
  signInWithSocial: vi.fn(),
  registerUser: vi.fn(),
  hasAccount: vi.fn(),
  postAuthDestination: vi.fn(),
  auth: { currentUser: null as unknown },
}))

vi.mock('react-router', () => ({ useNavigate: () => mocks.navigate }))
vi.mock('firebase/auth', () => ({ signOut: (...args: unknown[]) => mocks.signOut(...args) }))
vi.mock('../../../config/firebase', () => ({ auth: mocks.auth }))
vi.mock('../services/firebaseAuthService', () => ({
  firebaseAuthService: { signInWithSocial: (...args: unknown[]) => mocks.signInWithSocial(...args) },
}))
vi.mock('../services/userService', () => ({
  userService: {
    registerUser: (...args: unknown[]) => mocks.registerUser(...args),
    hasAccount: (...args: unknown[]) => mocks.hasAccount(...args),
  },
}))
vi.mock('../flow/postAuth', () => ({ postAuthDestination: () => mocks.postAuthDestination() }))

const googleUser = { email: 'thandi@gmail.com', displayName: 'Thandi Mokoena Nkosi', providerData: [] }

function signInAs(user: typeof googleUser | Omit<typeof googleUser, 'email'> & { email: null }) {
  mocks.signInWithSocial.mockImplementation(async () => {
    mocks.auth.currentUser = user
    return { user }
  })
}

describe('useSocialAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.auth.currentUser = null
    mocks.signOut.mockResolvedValue(undefined)
    mocks.registerUser.mockResolvedValue({})
    mocks.postAuthDestination.mockResolvedValue({ path: '/subscriptions' })
  })

  it('registers a new Google user without asking has-account, which refuses unregistered emails', async () => {
    signInAs(googleUser)
    const { result } = renderHook(() => useSocialAuth())

    await act(() => result.current.start('google'))

    expect(mocks.hasAccount).not.toHaveBeenCalled()
    expect(mocks.registerUser).toHaveBeenCalledWith({
      emailAddress: 'thandi@gmail.com',
      firstName: 'Thandi',
      lastName: 'Mokoena Nkosi',
    })
    expect(mocks.navigate).toHaveBeenCalledWith('/subscriptions', { state: undefined })
    expect(result.current.error).toBeNull()
  })

  it('signs an existing user in and sends them on (register returns the existing user)', async () => {
    signInAs(googleUser)
    mocks.postAuthDestination.mockResolvedValue({ path: '/dashboard' })
    const { result } = renderHook(() => useSocialAuth())

    await act(() => result.current.start('google'))

    expect(mocks.navigate).toHaveBeenCalledWith('/dashboard', { state: undefined })
    expect(mocks.signOut).not.toHaveBeenCalled()
  })

  it('signs out of Firebase when the API will not register the user', async () => {
    signInAs(googleUser)
    mocks.registerUser.mockRejectedValue({ isAxiosError: true, response: { status: 500, data: { message: 'Down' } } })
    const { result } = renderHook(() => useSocialAuth())

    await act(() => result.current.start('google'))

    expect(mocks.signOut).toHaveBeenCalledTimes(1)
    expect(mocks.navigate).not.toHaveBeenCalled()
    expect(result.current.error).toBeTruthy()
  })

  it('signs out when the account has no email address', async () => {
    signInAs({ ...googleUser, email: null })
    const { result } = renderHook(() => useSocialAuth())

    await act(() => result.current.start('facebook'))

    expect(mocks.signOut).toHaveBeenCalledTimes(1)
    expect(mocks.registerUser).not.toHaveBeenCalled()
    expect(result.current.error).toMatch(/email address/)
  })

  it('words a failure for the page it is used on', async () => {
    mocks.signInWithSocial.mockRejectedValue(new Error('Firebase: Error (auth/unmapped-error).'))
    const { result } = renderHook(() => useSocialAuth('signIn'))

    await act(() => result.current.start('google'))

    expect(result.current.error).toBe('We could not sign you in. Please try again.')
  })

  it('stays quiet when the customer closes the popup', async () => {
    mocks.signInWithSocial.mockRejectedValue(new Error('Firebase: Error (auth/popup-closed-by-user).'))
    const { result } = renderHook(() => useSocialAuth())

    await act(() => result.current.start('google'))

    expect(result.current.error).toBeNull()
    expect(mocks.registerUser).not.toHaveBeenCalled()
  })
})
