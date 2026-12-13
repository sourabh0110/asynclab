import type { FakeApiConfig, Jitter } from '../lib'

/** Everything the user can change in the controls panel. */
export interface ScenarioSettings {
  /** How many requests to send. */
  requestCount: number
  /** Most requests allowed in flight at the same time. */
  concurrency: number
  /** Extra attempts after a failure (0 = no retries). */
  retries: number
  baseDelayMs: number
  factor: number
  maxDelayMs: number
  jitter: Jitter
  /** Time limit per attempt, in ms. 0 means no timeout. */
  timeoutMs: number
  api: FakeApiConfig
}

export const defaultSettings: ScenarioSettings = {
  requestCount: 8,
  concurrency: 3,
  retries: 2,
  baseDelayMs: 300,
  factor: 2,
  maxDelayMs: 2000,
  jitter: 'full',
  timeoutMs: 2000,
  api: {
    minLatencyMs: 300,
    maxLatencyMs: 1200,
    failureRate: 0.3,
    hangRate: 0.1,
  },
}
