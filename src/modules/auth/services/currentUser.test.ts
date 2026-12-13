import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getSharedCurrentUser, invalidateSharedCurrentUser } from './currentUser'
import { userService } from './userService'
import type { User } from '../../../types'

vi.mock('../../../config/firebase', () => ({ auth: { currentUser: { uid: 'u1' } } }))
vi.mock('./userService', () => ({ userService: { getCurrentUser: vi.fn() } }))

const getCurrentUser = vi.mocked(userService.getCurrentUser)
const user = { id: '1' } as unknown as User

describe('getSharedCurrentUser', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    invalidateSharedCurrentUser()
  })

  it('makes one request for callers that ask together', async () => {
    getCurrentUser.mockResolvedValue(user)
    const [a, b] = await Promise.all([getSharedCurrentUser(), getSharedCurrentUser()])
    expect(a).toBe(user)
    expect(b).toBe(user)
    expect(getCurrentUser).toHaveBeenCalledTimes(1)
  })

  it('asks again when forced', async () => {
    getCurrentUser.mockResolvedValue(user)
    await getSharedCurrentUser()
    await getSharedCurrentUser({ force: true })
    expect(getCurrentUser).toHaveBeenCalledTimes(2)
  })

  it('does not serve a failed request to the next caller', async () => {
    getCurrentUser.mockRejectedValueOnce(new Error('boom')).mockResolvedValue(user)
    await expect(getSharedCurrentUser()).rejects.toThrow('boom')
    await expect(getSharedCurrentUser()).resolves.toBe(user)
    expect(getCurrentUser).toHaveBeenCalledTimes(2)
  })
})
