import type { AttemptOutcome, RequestRow, Segment } from '../sim/timelineStore'

interface Props {
  rows: RequestRow[]
  /** Current time in ms since the run started (for open segments and the "now" line). */
  nowMs: number
  running: boolean
}

const ROW_HEIGHT = 28
const BAR_HEIGHT = 16
const LABEL_WIDTH = 44
const WIDTH = 900
const AXIS_HEIGHT = 24

const outcomeClass: Record<AttemptOutcome, string> = {
  success: 'seg-success',
  error: 'seg-error',
  timeout: 'seg-timeout',
  cancelled: 'seg-cancelled',
}

function segmentClass(segment: Segment): string {
  if (segment.kind === 'queued') return 'seg-queued'
  if (segment.kind === 'backoff') return 'seg-backoff'
  return segment.outcome ? outcomeClass[segment.outcome] : 'seg-inflight'
}

function segmentLabel(row: RequestRow, segment: Segment, end: number): string {
  const duration = Math.round(end - segment.start)
  if (segment.kind === 'queued') return `${row.id}: waited in queue ${duration} ms`
  if (segment.kind === 'backoff') return `${row.id}: backoff ${duration} ms (planned ${segment.plannedMs} ms)`
  return `${row.id}: attempt ${segment.attempt}, ${segment.outcome ?? 'in flight'}, ${duration} ms`
}

/** Picks a tidy tick step (100, 250, 500, 1000 ms...) for the time axis. */
function tickStep(totalMs: number): number {
  const steps = [100, 250, 500, 1000, 2000, 5000, 10000]
  return steps.find((step) => totalMs / step <= 10) ?? 20000
}

/**
 * Draws one row per request. Each row is a series of bars:
 * grey = waiting in the queue, blue = request in flight, green/red/orange = how
 * the attempt ended, yellow striped = waiting before a retry (backoff).
 */
export function Timeline({ rows, nowMs, running }: Props) {
  if (rows.length === 0) {
    return <p className="empty">Press <strong>Run</strong> to send requests and watch them here.</p>
  }

  const lastEnd = Math.max(0, ...rows.flatMap((r) => r.segments.map((s) => s.end ?? nowMs)))
  const totalMs = Math.max(1000, running ? nowMs : lastEnd)
  const plotWidth = WIDTH - LABEL_WIDTH - 8
  const x = (ms: number) => LABEL_WIDTH + (ms / totalMs) * plotWidth
  const height = AXIS_HEIGHT + rows.length * ROW_HEIGHT
  const step = tickStep(totalMs)
  const ticks = Array.from({ length: Math.floor(totalMs / step) + 1 }, (_, i) => i * step)

  return (
    <svg className="timeline" viewBox={`0 0 ${WIDTH} ${height}`} role="img"
      aria-label={`Timeline of ${rows.length} requests`}>
      <defs>
        <pattern id="stripes" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" className="stripe-bg" />
          <line x1="0" y1="0" x2="0" y2="6" className="stripe-line" strokeWidth="3" />
        </pattern>
      </defs>

      {ticks.map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={AXIS_HEIGHT - 4} y2={height} className="grid" />
          <text x={x(t)} y={12} className="tick" textAnchor="middle">
            {t >= 1000 ? `${t / 1000}s` : `${t}ms`}
          </text>
        </g>
      ))}

      {rows.map((row, i) => {
        const y = AXIS_HEIGHT + i * ROW_HEIGHT + (ROW_HEIGHT - BAR_HEIGHT) / 2
        return (
          <g key={row.id} data-testid={`row-${row.id}`} data-status={row.status}>
            <text x={4} y={y + BAR_HEIGHT - 3} className="row-label">{row.id}</text>
            {row.segments.map((segment, j) => {
              const end = segment.end ?? nowMs
              const width = Math.max(2, x(end) - x(segment.start))
              return (
                <rect key={j} x={x(segment.start)} y={y} width={width} height={BAR_HEIGHT} rx={3}
                  className={segmentClass(segment)}
                  fill={segment.kind === 'backoff' ? 'url(#stripes)' : undefined}>
                  <title>{segmentLabel(row, segment, end)}</title>
                </rect>
              )
            })}
          </g>
        )
      })}

      {running && <line x1={x(nowMs)} x2={x(nowMs)} y1={AXIS_HEIGHT - 6} y2={height} className="now-line" />}
    </svg>
  )
}
