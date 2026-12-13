import { isAbortError, throwIfAborted } from './errors'
import { sleep } from './sleep'

export type Jitter = 'none' | 'full' | 'equal'

export interface BackoffOptions {
  /** Delay before the first retry, in ms. */
  baseDelayMs: number
  /** Each retry waits `factor` times longer than the one before. */
  factor: number
  /** Upper limit for a single wait, in ms. */
  maxDelayMs: number
  /** How much randomness to add, so many clients don't retry at the same moment. */
  jitter: Jitter
}

export interface RetryOptions extends BackoffOptions {
  /** How many extra attempts after the first one fails. */
  retries: number
  /** Return false to stop retrying for this error. Aborts never retry. */
  shouldRetry?: (error: unknown, attempt: number) => boolean
  /** Called before each wait, useful for logging or the timeline. */
  onRetry?: (info: { attempt: number; delayMs: number; error: unknown }) => void
  signal?: AbortSignal
  /** Injectable random source (0 to 1) so tests are predictable. */
  random?: () => number
}

/**
 * Works out how long to wait before retry number `attempt` (1-based).
 * Example with base 100ms, factor 2: 100, 200, 400, 800... capped at maxDelayMs.
 */
export function computeBackoff(
  attempt: number,
  { baseDelayMs, factor, maxDelayMs, jitter }: BackoffOptions,
  random: () => number = Math.random,
): number {
  const exponential = Math.min(maxDelayMs, baseDelayMs * factor ** (attempt - 1))
  switch (jitter) {
    case 'full':
      return Math.round(random() * exponential)
    case 'equal':
      return Math.round(exponential / 2 + random() * (exponential / 2))
    default:
      return exponential
  }
}

/**
 * Calls `task`. If it fails, waits (exponential backoff) and tries again,
 * up to `retries` extra times. The task receives the attempt number (1-based).
 */
export async function retry<T>(
  task: (attempt: number) => Promise<T>,
  options: RetryOptions,
): Promise<T> {
  const { retries, shouldRetry = () => true, onRetry, signal, random } = options

  for (let attempt = 1; ; attempt++) {
    throwIfAborted(signal)
    try {
      return await task(attempt)
    } catch (error) {
      const outOfAttempts = attempt > retries
      if (outOfAttempts || isAbortError(error) || !shouldRetry(error, attempt)) {
        throw error
      }
      const delayMs = computeBackoff(attempt, options, random)
      onRetry?.({ attempt, delayMs, error })
      await sleep(delayMs, signal)
    }
  }
}
