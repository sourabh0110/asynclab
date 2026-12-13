import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AbortError, ApiError } from '../errors'
import { computeBackoff, retry, type RetryOptions } from '../retry'

const base: RetryOptions = {
  retries: 3,
  baseDelayMs: 100,
  factor: 2,
  maxDelayMs: 1000,
  jitter: 'none',
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('computeBackoff', () => {
  it('doubles the delay each attempt and respects the cap', () => {
    const delays = [1, 2, 3, 4, 5].map((attempt) => computeBackoff(attempt, base))
    expect(delays).toEqual([100, 200, 400, 800, 1000])
  })

  it('full jitter picks a value between 0 and the exponential delay', () => {
    expect(computeBackoff(3, { ...base, jitter: 'full' }, () => 0)).toBe(0)
    expect(computeBackoff(3, { ...base, jitter: 'full' }, () => 0.5)).toBe(200)
  })

  it('equal jitter keeps at least half of the delay', () => {
    expect(computeBackoff(3, { ...base, jitter: 'equal' }, () => 0)).toBe(200)
    expect(computeBackoff(3, { ...base, jitter: 'equal' }, () => 1)).toBe(400)
  })
})

describe('retry', () => {
  it('returns as soon as an attempt succeeds', async () => {
    const task = vi
      .fn<(attempt: number) => Promise<string>>()
      .mockRejectedValueOnce(new ApiError(500))
      .mockResolvedValueOnce('ok')
    const onRetry = vi.fn()

    const promise = retry(task, { ...base, onRetry })
    await vi.advanceTimersByTimeAsync(100)

    await expect(promise).resolves.toBe('ok')
    expect(task).toHaveBeenCalledTimes(2)
    expect(onRetry).toHaveBeenCalledWith(expect.objectContaining({ attempt: 1, delayMs: 100 }))
  })

  it('gives up after the allowed retries and throws the last error', async () => {
    const task = vi.fn().mockRejectedValue(new ApiError(500))
    const promise = retry(task, base)
    const assertion = expect(promise).rejects.toBeInstanceOf(ApiError)
    await vi.advanceTimersByTimeAsync(100 + 200 + 400)
    await assertion
    expect(task).toHaveBeenCalledTimes(4) // 1 attempt + 3 retries
  })

  it('stops early when shouldRetry returns false', async () => {
    const task = vi.fn().mockRejectedValue(new ApiError(404))
    const shouldRetry = (e: unknown) => e instanceof ApiError && e.status >= 500
    await expect(retry(task, { ...base, shouldRetry })).rejects.toBeInstanceOf(ApiError)
    expect(task).toHaveBeenCalledTimes(1)
  })

  it('stops waiting and throws AbortError when cancelled during backoff', async () => {
    const controller = new AbortController()
    const task = vi.fn().mockRejectedValue(new ApiError(500))
    const promise = retry(task, { ...base, signal: controller.signal })
    const assertion = expect(promise).rejects.toBeInstanceOf(AbortError)
    await vi.advanceTimersByTimeAsync(50) // in the middle of the first wait
    controller.abort()
    await assertion
    expect(task).toHaveBeenCalledTimes(1)
  })
})
