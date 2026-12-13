import {
  createFakeApi,
  createLimiter,
  isAbortError,
  isTimeoutError,
  retry,
  withTimeout,
  type FakeResponse,
} from '../lib'
import type { ScenarioSettings } from './settings'
import type { TimelineStore } from './timelineStore'

export interface RunOptions {
  signal?: AbortSignal
  /** Injectable clock and randomness, so tests can control time and outcomes. */
  now?: () => number
  random?: () => number
}

/**
 * Sends `requestCount` requests through the full pipeline and records every
 * step in the store:
 *
 *   queue (limiter)  ->  retry with backoff  ->  timeout  ->  fake API
 *
 * Resolves when every request has finished, failed or been cancelled.
 */
export async function runScenario(
  settings: ScenarioSettings,
  store: TimelineStore,
  { signal, now = Date.now, random = Math.random }: RunOptions = {},
): Promise<void> {
  const startedAt = now()
  const elapsed = () => now() - startedAt

  const ids = Array.from({ length: settings.requestCount }, (_, i) => `#${i + 1}`)
  store.start(ids, startedAt)

  const limiter = createLimiter(settings.concurrency)
  const unsubscribe = limiter.subscribe((state) => store.setLimiter(state))
  store.setLimiter(limiter.getState())
  const api = createFakeApi(() => settings.api, random)

  // One attempt: call the API, with a time limit if one is set.
  const attemptOnce = (id: string): Promise<FakeResponse> =>
    settings.timeoutMs > 0
      ? withTimeout((attemptSignal) => api(id, attemptSignal), settings.timeoutMs, signal)
      : api(id, signal)

  const runRequest = (id: string) =>
    limiter
      .run(
        () =>
          retry(
            async (attempt) => {
              store.attemptStart(id, attempt, elapsed())
              try {
                const result = await attemptOnce(id)
                store.attemptEnd(id, 'success', elapsed())
                return result
              } catch (error) {
                const outcome = isAbortError(error) ? 'cancelled' : isTimeoutError(error) ? 'timeout' : 'error'
                store.attemptEnd(id, outcome, elapsed())
                throw error
              }
            },
            {
              retries: settings.retries,
              baseDelayMs: settings.baseDelayMs,
              factor: settings.factor,
              maxDelayMs: settings.maxDelayMs,
              jitter: settings.jitter,
              signal,
              random,
              onRetry: ({ delayMs }) => store.backoffStart(id, elapsed(), delayMs),
            },
          ),
        signal,
      )
      .then(
        () => store.finish(id, 'success', elapsed()),
        (error: unknown) => {
          const status = isAbortError(error) ? 'cancelled' : isTimeoutError(error) ? 'timeout' : 'failed'
          store.finish(id, status, elapsed())
        },
      )

  try {
    // allSettled-style: runRequest never rejects, so we simply wait for all.
    await Promise.all(ids.map(runRequest))
  } finally {
    unsubscribe()
    store.end(elapsed())
  }
}
