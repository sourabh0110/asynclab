import { TimeoutError, throwIfAborted } from './errors'

/**
 * Runs `task` with a time limit.
 *
 * The task receives its own AbortSignal. That signal is aborted when either
 * the time limit is reached or the optional `parentSignal` is aborted,
 * so the task can stop its work (for example, cancel a fetch).
 */
export async function withTimeout<T>(
  task: (signal: AbortSignal) => Promise<T>,
  ms: number,
  parentSignal?: AbortSignal,
): Promise<T> {
  throwIfAborted(parentSignal)

  const controller = new AbortController()
  const onParentAbort = () => controller.abort(parentSignal?.reason)
  parentSignal?.addEventListener('abort', onParentAbort, { once: true })

  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new TimeoutError(ms)
      reject(error)
      controller.abort(error)
    }, ms)
  })

  try {
    return await Promise.race([task(controller.signal), timeout])
  } catch (error) {
    // Aborting the task makes it reject too (usually with AbortError).
    // If the abort was caused by our timer, report the timeout instead.
    if (controller.signal.reason instanceof TimeoutError) throw controller.signal.reason
    throw error
  } finally {
    clearTimeout(timer)
    parentSignal?.removeEventListener('abort', onParentAbort)
  }
}
