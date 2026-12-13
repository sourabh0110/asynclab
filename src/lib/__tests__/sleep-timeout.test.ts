import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AbortError, TimeoutError } from '../errors'
import { sleep } from '../sleep'
import { withTimeout } from '../timeout'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('sleep', () => {
  it('resolves after the given time', async () => {
    const done = vi.fn()
    sleep(100).then(done)
    await vi.advanceTimersByTimeAsync(99)
    expect(done).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(done).toHaveBeenCalled()
  })

  it('rejects with AbortError when aborted while waiting', async () => {
    const controller = new AbortController()
    const promise = sleep(1000, controller.signal)
    controller.abort()
    await expect(promise).rejects.toBeInstanceOf(AbortError)
  })

  it('rejects immediately if the signal is already aborted', async () => {
    await expect(sleep(10, AbortSignal.abort())).rejects.toBeInstanceOf(AbortError)
  })
})

describe('withTimeout', () => {
  it('returns the task result when it finishes in time', async () => {
    const promise = withTimeout(() => sleep(50).then(() => 'ok'), 100)
    await vi.advanceTimersByTimeAsync(50)
    await expect(promise).resolves.toBe('ok')
  })

  it('rejects with TimeoutError and aborts the task signal when too slow', async () => {
    let taskSignal: AbortSignal | undefined
    const promise = withTimeout((signal) => {
      taskSignal = signal
      return sleep(1000, signal)
    }, 100)
    const assertion = expect(promise).rejects.toBeInstanceOf(TimeoutError)
    await vi.advanceTimersByTimeAsync(100)
    await assertion
    expect(taskSignal?.aborted).toBe(true)
  })

  it('passes a parent abort through to the task', async () => {
    const parent = new AbortController()
    const promise = withTimeout((signal) => sleep(1000, signal), 5000, parent.signal)
    parent.abort()
    await expect(promise).rejects.toBeInstanceOf(AbortError)
  })
})
