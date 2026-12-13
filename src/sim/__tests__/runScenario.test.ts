import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runScenario } from '../runScenario'
import { defaultSettings, type ScenarioSettings } from '../settings'
import { createTimelineStore } from '../timelineStore'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const settings = (overrides: Partial<ScenarioSettings> = {}, api: Partial<ScenarioSettings['api']> = {}) => ({
  ...defaultSettings,
  jitter: 'none' as const,
  ...overrides,
  api: { ...defaultSettings.api, minLatencyMs: 100, maxLatencyMs: 100, failureRate: 0, hangRate: 0, ...api },
})

describe('runScenario', () => {
  it('runs every request and respects the concurrency limit', async () => {
    const store = createTimelineStore()
    let maxActive = 0
    store.subscribe(() => {
      maxActive = Math.max(maxActive, store.getSnapshot().limiter.active)
    })

    const done = runScenario(settings({ requestCount: 5, concurrency: 2 }), store)
    await vi.advanceTimersByTimeAsync(300) // 3 waves of 100ms
    await done

    const snap = store.getSnapshot()
    expect(snap.running).toBe(false)
    expect(snap.rows.map((r) => r.status)).toEqual(Array(5).fill('success'))
    expect(maxActive).toBe(2)
    expect(snap.durationMs).toBe(300)
  })

  it('records failed attempts, backoff waits and the final failure', async () => {
    const store = createTimelineStore()
    const done = runScenario(
      settings({ requestCount: 1, retries: 2, baseDelayMs: 50, factor: 2 }, { failureRate: 1 }),
      store,
    )
    await vi.advanceTimersByTimeAsync(100 + 50 + 100 + 100 + 100)
    await done

    const [row] = store.getSnapshot().rows
    expect(row.status).toBe('failed')
    expect(row.attempts).toBe(3)
    expect(row.segments.map((s) => s.kind)).toEqual(['queued', 'attempt', 'backoff', 'attempt', 'backoff', 'attempt'])
    expect(row.segments.filter((s) => s.kind === 'backoff').map((s) => s.plannedMs)).toEqual([50, 100])
  })

  it('marks hanging requests as timed out', async () => {
    const store = createTimelineStore()
    const done = runScenario(settings({ requestCount: 1, retries: 0, timeoutMs: 500 }, { hangRate: 1 }), store)
    await vi.advanceTimersByTimeAsync(500)
    await done
    expect(store.getSnapshot().rows[0].status).toBe('timeout')
  })

  it('cancels running and queued requests when aborted', async () => {
    const store = createTimelineStore()
    const controller = new AbortController()
    const done = runScenario(settings({ requestCount: 4, concurrency: 1 }), store, { signal: controller.signal })

    await vi.advanceTimersByTimeAsync(150) // first done, second in flight, two queued
    controller.abort()
    await done

    const statuses = store.getSnapshot().rows.map((r) => r.status)
    expect(statuses).toEqual(['success', 'cancelled', 'cancelled', 'cancelled'])
    // every segment is closed after a cancel
    expect(store.getSnapshot().rows.every((r) => r.segments.every((s) => s.end !== undefined))).toBe(true)
  })
})
