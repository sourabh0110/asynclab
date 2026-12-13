import { AbortError } from './errors'

/**
 * Waits for `ms` milliseconds. If the signal is aborted while waiting,
 * the timer is cleared and the promise rejects with an AbortError.
 */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new AbortError())
      return
    }

    const onAbort = () => {
      clearTimeout(timer)
      reject(new AbortError())
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)

    signal?.addEventListener('abort', onAbort, { once: true })
  })
}
