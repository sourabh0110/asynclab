import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AbortError, ApiError, TimeoutError } from '../errors'
import { createFakeApi, defaultFakeApiConfig } from '../fakeApi'
import { withTimeout } from '../timeout'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

/** Returns the given numbers in order, one per call to random(). */
const sequence = (...values: number[]) => () => values.shift() ?? 0

describe('createFakeApi', () => {
  it('succeeds after a latency between min and max', async () => {
    // hang check 0.9 (no hang), latency 0.5 (midpoint), failure check 0.9 (no failure)
    const api = createFakeApi(() => defaultFakeApiConfig, sequence(0.9, 0.5, 0.9))
    const promise = api('req-1')
    await vi.advanceTimersByTimeAsync(900) // 300 + 0.5 * 1200
    await expect(promise).resolves.toEqual({ id: 'req-1', latencyMs: 900 })
  })

  it('fails with ApiError 500 according to the failure rate', async () => {
    const api = createFakeApi(() => defaultFakeApiConfig, sequence(0.9, 0, 0.1))
    const promise = api('req-2')
    const assertion = expect(promise).rejects.toBeInstanceOf(ApiError)
    await vi.advanceTimersByTimeAsync(300)
    await assertion
  })

  it('can hang until a timeout cancels it', async () => {
    const config = { ...defaultFakeApiConfig, hangRate: 1 }
    const api = createFakeApi(() => config, sequence(0))
    const promise = withTimeout((signal) => api('req-3', signal), 2000)
    const assertion = expect(promise).rejects.toBeInstanceOf(TimeoutError)
    await vi.advanceTimersByTimeAsync(2000)
    await assertion
  })

  it('stops immediately when aborted', async () => {
    const api = createFakeApi(() => defaultFakeApiConfig, sequence(0.9, 1, 0.9))
    const controller = new AbortController()
    const promise = api('req-4', controller.signal)
    controller.abort()
    await expect(promise).rejects.toBeInstanceOf(AbortError)
  })
})
