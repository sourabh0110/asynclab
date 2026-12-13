import { AbortError } from './errors'

export interface LimiterState {
  active: number
  pending: number
  concurrency: number
}

export interface Limiter {
  /** Runs `task` as soon as a slot is free. Resolves or rejects with the task's result. */
  run<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T>
  /** Changes the limit at runtime. Raising it starts queued tasks right away. */
  setConcurrency(concurrency: number): void
  getState(): LimiterState
  /** Called every time `active` or `pending` changes. Returns an unsubscribe function. */
  subscribe(listener: (state: LimiterState) => void): () => void
}

interface QueueItem {
  start: () => void
  cancel: () => void
}

/**
 * A request queue that allows at most `concurrency` tasks at the same time.
 * Extra tasks wait in first-in, first-out order.
 */
export function createLimiter(initialConcurrency: number): Limiter {
  if (initialConcurrency < 1) throw new RangeError('concurrency must be at least 1')

  let concurrency = initialConcurrency
  let active = 0
  const queue: QueueItem[] = []
  const listeners = new Set<(state: LimiterState) => void>()

  const getState = (): LimiterState => ({ active, pending: queue.length, concurrency })
  const notify = () => listeners.forEach((listener) => listener(getState()))

  const next = () => {
    while (active < concurrency && queue.length > 0) {
      queue.shift()!.start()
    }
    notify()
  }

  function run<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      if (signal?.aborted) {
        reject(new AbortError())
        return
      }

      const item: QueueItem = {
        start: () => {
          signal?.removeEventListener('abort', onAbort)
          active++
          task()
            .then(resolve, reject)
            .finally(() => {
              active--
              next()
            })
        },
        cancel: () => reject(new AbortError()),
      }

      // If cancelled while still waiting in the queue, remove it and reject.
      const onAbort = () => {
        const index = queue.indexOf(item)
        if (index !== -1) {
          queue.splice(index, 1)
          item.cancel()
          notify()
        }
      }
      signal?.addEventListener('abort', onAbort, { once: true })

      queue.push(item)
      next()
    })
  }

  return {
    run,
    getState,
    setConcurrency(value) {
      if (value < 1) throw new RangeError('concurrency must be at least 1')
      concurrency = value
      next()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
