import { ApiError } from './errors'
import { sleep } from './sleep'

export interface FakeApiConfig {
  /** Shortest response time, in ms. */
  minLatencyMs: number
  /** Longest response time, in ms. */
  maxLatencyMs: number
  /** Chance (0 to 1) that a request fails with a 500 error. */
  failureRate: number
  /** Chance (0 to 1) that a request never answers, to demonstrate timeouts. */
  hangRate: number
}

export interface FakeResponse {
  id: string
  latencyMs: number
}

const MAX_TIMER_MS = 2 ** 31 - 1

export const defaultFakeApiConfig: FakeApiConfig = {
  minLatencyMs: 300,
  maxLatencyMs: 1500,
  failureRate: 0.3,
  hangRate: 0,
}

/**
 * A pretend server that runs in the browser. Every request waits a random
 * time, then succeeds, fails, or (with `hangRate`) never answers. It respects
 * AbortSignal, so cancelled requests stop right away.
 */
export function createFakeApi(
  getConfig: () => FakeApiConfig,
  random: () => number = Math.random,
) {
  return async function request(id: string, signal?: AbortSignal): Promise<FakeResponse> {
    const { minLatencyMs, maxLatencyMs, failureRate, hangRate } = getConfig()

    if (random() < hangRate) {
      // Wait "forever" (the largest delay setTimeout supports, ~24.8 days)
      // until someone aborts us, for example a timeout.
      await sleep(MAX_TIMER_MS, signal)
    }

    const latencyMs = Math.round(minLatencyMs + random() * (maxLatencyMs - minLatencyMs))
    await sleep(latencyMs, signal)

    if (random() < failureRate) throw new ApiError(500)
    return { id, latencyMs }
  }
}
