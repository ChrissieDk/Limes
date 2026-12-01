import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { usePublicPlanCatalogue } from './usePublicPlanCatalogue'
import { loadPublicPlanCatalogue } from '../services/publicPlans'
import { TEST_CATALOGUE } from '../../../test/publicCatalogue'

vi.mock('../services/publicPlans', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/publicPlans')>()),
  loadPublicPlanCatalogue: vi.fn(),
}))

const load = vi.mocked(loadPublicPlanCatalogue)

describe('usePublicPlanCatalogue', () => {
  beforeEach(() => {
    load.mockReset()
  })

  it('starts loading, then holds the catalogue', async () => {
    load.mockResolvedValue(TEST_CATALOGUE)
    const { result } = renderHook(() => usePublicPlanCatalogue())
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.catalogue).toBe(TEST_CATALOGUE)
  })

  it('reports an error, and retry loads again', async () => {
    load.mockRejectedValueOnce(new Error('offline'))
    const { result } = renderHook(() => usePublicPlanCatalogue())
    await waitFor(() => expect(result.current.status).toBe('error'))

    load.mockResolvedValueOnce(TEST_CATALOGUE)
    act(() => result.current.retry())
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(load).toHaveBeenCalledTimes(2)
  })
})
