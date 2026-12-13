import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AbortError } from '../errors'
import { createLimiter } from '../limiter'
import { sleep } from '../sleep'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('createLimiter', () => {
  it('never runs more than `concurrency` tasks at once', async () => {
    const limiter = createLimiter(2)
    let running = 0
    let maxRunning = 0
    const task = async () => {
      running++
      maxRunning = Math.max(maxRunning, running)
      await sleep(100)
      running--
    }

    const all = Promise.all(Array.from({ length: 5 }, () => limiter.run(task)))
    expect(limiter.getState()).toEqual({ active: 2, pending: 3, concurrency: 2 })

    await vi.advanceTimersByTimeAsync(300)
    await all
    expect(maxRunning).toBe(2)
    expect(limiter.getState()).toEqual({ active: 0, pending: 0, concurrency: 2 })
  })

  it('runs queued tasks in first-in, first-out order', async () => {
    const limiter = createLimiter(1)
    const order: number[] = []
    const all = Promise.all(
      [1, 2, 3].map((n) => limiter.run(async () => { order.push(n); await sleep(10) })),
    )
    await vi.advanceTimersByTimeAsync(30)
    await all
    expect(order).toEqual([1, 2, 3])
  })

  it('removes a task from the queue when it is cancelled before starting', async () => {
    const limiter = createLimiter(1)
    const controller = new AbortController()
    const first = limiter.run(() => sleep(100))
    const second = limiter.run(() => sleep(100), controller.signal)

    expect(limiter.getState().pending).toBe(1)
    controller.abort()
    await expect(second).rejects.toBeInstanceOf(AbortError)
    expect(limiter.getState().pending).toBe(0)

    await vi.advanceTimersByTimeAsync(100)
    await first
  })

  it('starts waiting tasks immediately when the limit is raised', async () => {
    const limiter = createLimiter(1)
    const tasks = [1, 2, 3].map(() => limiter.run(() => sleep(100)))
    expect(limiter.getState().active).toBe(1)
    limiter.setConcurrency(3)
    expect(limiter.getState()).toMatchObject({ active: 3, pending: 0 })
    await vi.advanceTimersByTimeAsync(100)
    await Promise.all(tasks)
  })

  it('notifies subscribers when the state changes', async () => {
    const limiter = createLimiter(1)
    const listener = vi.fn()
    limiter.subscribe(listener)
    const done = limiter.run(() => sleep(10))
    expect(listener).toHaveBeenLastCalledWith({ active: 1, pending: 0, concurrency: 1 })
    await vi.advanceTimersByTimeAsync(10)
    await done
    expect(listener).toHaveBeenLastCalledWith({ active: 0, pending: 0, concurrency: 1 })
  })
})
