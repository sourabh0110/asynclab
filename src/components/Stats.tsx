import type { TimelineSnapshot } from '../sim/timelineStore'

/** Summary cards: how many requests ended each way, attempts used, and the queue right now. */
export function Stats({ snapshot }: { snapshot: TimelineSnapshot }) {
  const { rows, limiter, running, durationMs } = snapshot
  const count = (status: string) => rows.filter((r) => r.status === status).length
  const attempts = rows.reduce((sum, r) => sum + r.attempts, 0)

  const cards = [
    { label: 'Succeeded', value: count('success'), className: 'stat-success' },
    { label: 'Failed', value: count('failed'), className: 'stat-error' },
    { label: 'Timed out', value: count('timeout'), className: 'stat-timeout' },
    { label: 'Cancelled', value: count('cancelled'), className: 'stat-cancelled' },
    { label: 'Total attempts', value: attempts, className: '' },
    { label: 'In flight / queued', value: `${limiter.active} / ${limiter.pending}`, className: '' },
    {
      label: 'Total time',
      value: running ? 'running…' : durationMs !== undefined ? `${(durationMs / 1000).toFixed(2)} s` : '–',
      className: '',
    },
  ]

  return (
    <section aria-label="Run summary">
      <dl className="stats" aria-live="polite">
        {cards.map((card) => (
          <div key={card.label} className={`stat ${card.className}`}>
            <dt>{card.label}</dt>
            <dd>{card.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function Legend() {
  const items = [
    ['seg-queued', 'Waiting in queue'],
    ['seg-inflight', 'In flight'],
    ['seg-success', 'Succeeded'],
    ['seg-error', 'Failed (server error)'],
    ['seg-timeout', 'Timed out'],
    ['seg-backoff', 'Backoff before retry'],
    ['seg-cancelled', 'Cancelled'],
  ]
  return (
    <ul className="legend">
      {items.map(([className, label]) => (
        <li key={className}><span className={`swatch ${className}`} aria-hidden="true" />{label}</li>
      ))}
    </ul>
  )
}
