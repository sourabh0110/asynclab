import type { LimiterState } from '../lib'

export type AttemptOutcome = 'success' | 'error' | 'timeout' | 'cancelled'
export type RequestStatus = 'queued' | 'running' | 'backoff' | 'success' | 'failed' | 'timeout' | 'cancelled'

/** One bar on the timeline. Times are ms since the run started. */
export type Segment =
  | { kind: 'queued'; start: number; end?: number }
  | { kind: 'attempt'; attempt: number; start: number; end?: number; outcome?: AttemptOutcome }
  | { kind: 'backoff'; start: number; end?: number; plannedMs: number }

export interface RequestRow {
  id: string
  status: RequestStatus
  attempts: number
  segments: Segment[]
  finishedAt?: number
}

export interface TimelineSnapshot {
  running: boolean
  /** Date.now() when the run started, used to draw the live "now" line. */
  startedAt?: number
  /** Total run time in ms, set when the run ends. */
  durationMs?: number
  rows: RequestRow[]
  limiter: LimiterState
}

const emptySnapshot: TimelineSnapshot = {
  running: false,
  rows: [],
  limiter: { active: 0, pending: 0, concurrency: 0 },
}

/** Closes the last segment if it is still open. */
function closeOpen(segments: Segment[], at: number): Segment[] {
  const last = segments.at(-1)
  if (!last || last.end !== undefined) return segments
  const closed: Segment =
    last.kind === 'attempt' ? { ...last, end: at, outcome: last.outcome ?? 'cancelled' } : { ...last, end: at }
  return [...segments.slice(0, -1), closed]
}

/**
 * Holds the state of the current run and tells React when it changes.
 *
 * Every update creates new objects instead of changing old ones (immutable
 * updates), so React's useSyncExternalStore can spot changes with a simple
 * reference check and only re-render when something really changed.
 */
export function createTimelineStore() {
  let snapshot = emptySnapshot
  const listeners = new Set<() => void>()

  const set = (next: TimelineSnapshot) => {
    snapshot = next
    listeners.forEach((listener) => listener())
  }

  const updateRow = (id: string, change: (row: RequestRow) => RequestRow) =>
    set({ ...snapshot, rows: snapshot.rows.map((row) => (row.id === id ? change(row) : row)) })

  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getSnapshot: () => snapshot,

    start(ids: string[], startedAt: number) {
      set({
        running: true,
        startedAt,
        rows: ids.map((id) => ({ id, status: 'queued', attempts: 0, segments: [{ kind: 'queued', start: 0 }] })),
        limiter: snapshot.limiter,
      })
    },

    setLimiter(limiter: LimiterState) {
      set({ ...snapshot, limiter })
    },

    attemptStart(id: string, attempt: number, at: number) {
      updateRow(id, (row) => ({
        ...row,
        status: 'running',
        attempts: attempt,
        segments: [...closeOpen(row.segments, at), { kind: 'attempt', attempt, start: at }],
      }))
    },

    attemptEnd(id: string, outcome: AttemptOutcome, at: number) {
      updateRow(id, (row) => {
        const last = row.segments.at(-1)
        if (last?.kind !== 'attempt' || last.end !== undefined) return row
        return { ...row, segments: [...row.segments.slice(0, -1), { ...last, end: at, outcome }] }
      })
    },

    backoffStart(id: string, at: number, plannedMs: number) {
      updateRow(id, (row) => ({
        ...row,
        status: 'backoff',
        segments: [...closeOpen(row.segments, at), { kind: 'backoff', start: at, plannedMs }],
      }))
    },

    finish(id: string, status: RequestStatus, at: number) {
      updateRow(id, (row) => ({ ...row, status, finishedAt: at, segments: closeOpen(row.segments, at) }))
    },

    end(durationMs: number) {
      set({ ...snapshot, running: false, durationMs })
    },

    reset() {
      set(emptySnapshot)
    },
  }
}

export type TimelineStore = ReturnType<typeof createTimelineStore>
