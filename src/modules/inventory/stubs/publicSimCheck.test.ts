import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkSimPublic, isValidIccidFormat, normalizeIccid } from './publicSimCheck'

describe('publicSimCheck stub', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  const run = async (iccid: string) => {
    const promise = checkSimPublic(iccid)
    await vi.runAllTimersAsync()
    return promise
  }

  it('validates ICCID format (19-20 digits, spaces ignored)', () => {
    expect(isValidIccidFormat('8927078220008762165')).toBe(true)
    expect(isValidIccidFormat('8927 0782 2000 8762 1655')).toBe(true)
    expect(isValidIccidFormat('89270782200087621')).toBe(false)
    expect(isValidIccidFormat('89270782200087621abc')).toBe(false)
    expect(normalizeIccid(' 1234-5678 ')).toBe('12345678')
  })

  it('returns AVAILABLE for a valid ICCID', async () => {
    const outcome = await run('8927078220008762165')
    expect(outcome.ok).toBe(true)
  })

  it('returns RESERVED for the reserved test ICCID', async () => {
    const outcome = await run('8927078220008760000')
    expect(outcome).toMatchObject({ ok: false, status: 'RESERVED' })
  })

  it('returns NOT_FOUND for the unknown test ICCID and malformed input', async () => {
    expect(await run('8927078220008769999')).toMatchObject({ ok: false, status: 'NOT_FOUND' })
    expect(await run('123')).toMatchObject({ ok: false, status: 'NOT_FOUND' })
  })
})
