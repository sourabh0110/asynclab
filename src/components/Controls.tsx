import type { Jitter } from '../lib'
import type { ScenarioSettings } from '../sim/settings'

interface Props {
  settings: ScenarioSettings
  onChange: (settings: ScenarioSettings) => void
  disabled: boolean
}

interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  format?: (value: number) => string
  hint?: string
  disabled: boolean
  onChange: (value: number) => void
}

function Slider({ label, value, min, max, step = 1, format = String, hint, disabled, onChange }: SliderProps) {
  const id = `slider-${label.toLowerCase().replace(/\W+/g, '-')}`
  return (
    <div className="field">
      <label htmlFor={id}>
        {label} <output htmlFor={id}>{format(value)}</output>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {hint && <small>{hint}</small>}
    </div>
  )
}

const ms = (v: number) => `${v} ms`
const pct = (v: number) => `${Math.round(v * 100)}%`

export function Controls({ settings, onChange, disabled }: Props) {
  const set = <K extends keyof ScenarioSettings>(key: K, value: ScenarioSettings[K]) =>
    onChange({ ...settings, [key]: value })
  const setApi = <K extends keyof ScenarioSettings['api']>(key: K, value: ScenarioSettings['api'][K]) =>
    onChange({ ...settings, api: { ...settings.api, [key]: value } })

  return (
    <form className="controls" onSubmit={(e) => e.preventDefault()} aria-label="Scenario settings">
      <fieldset disabled={disabled}>
        <legend>Requests</legend>
        <Slider label="Requests" value={settings.requestCount} min={1} max={20} disabled={disabled}
          onChange={(v) => set('requestCount', v)} />
        <Slider label="Concurrency" value={settings.concurrency} min={1} max={10} disabled={disabled}
          hint="Most requests in flight at once; the rest wait in a queue."
          onChange={(v) => set('concurrency', v)} />
        <Slider label="Timeout" value={settings.timeoutMs} min={0} max={5000} step={100} disabled={disabled}
          format={(v) => (v === 0 ? 'off' : ms(v))} hint="Time limit per attempt."
          onChange={(v) => set('timeoutMs', v)} />
      </fieldset>

      <fieldset disabled={disabled}>
        <legend>Retry and backoff</legend>
        <Slider label="Retries" value={settings.retries} min={0} max={5} disabled={disabled}
          onChange={(v) => set('retries', v)} />
        <Slider label="Base delay" value={settings.baseDelayMs} min={50} max={2000} step={50} format={ms}
          disabled={disabled} onChange={(v) => set('baseDelayMs', v)} />
        <Slider label="Factor" value={settings.factor} min={1} max={4} step={0.5} format={(v) => `×${v}`}
          disabled={disabled} hint="Each wait is this many times longer than the last."
          onChange={(v) => set('factor', v)} />
        <Slider label="Max delay" value={settings.maxDelayMs} min={100} max={10000} step={100} format={ms}
          disabled={disabled} onChange={(v) => set('maxDelayMs', v)} />
        <div className="field">
          <label htmlFor="jitter">Jitter</label>
          <select id="jitter" value={settings.jitter} disabled={disabled}
            onChange={(e) => set('jitter', e.target.value as Jitter)}>
            <option value="none">None (exact waits)</option>
            <option value="full">Full (0 to the full wait)</option>
            <option value="equal">Equal (half to the full wait)</option>
          </select>
          <small>Randomness stops many clients retrying at the same moment.</small>
        </div>
      </fieldset>

      <fieldset disabled={disabled}>
        <legend>Fake API</legend>
        <Slider label="Min latency" value={settings.api.minLatencyMs} min={50} max={3000} step={50} format={ms}
          disabled={disabled}
          onChange={(v) => onChange({
            ...settings,
            api: { ...settings.api, minLatencyMs: v, maxLatencyMs: Math.max(v, settings.api.maxLatencyMs) },
          })} />
        <Slider label="Max latency" value={settings.api.maxLatencyMs} min={50} max={3000} step={50} format={ms}
          disabled={disabled}
          onChange={(v) => onChange({
            ...settings,
            api: { ...settings.api, maxLatencyMs: v, minLatencyMs: Math.min(v, settings.api.minLatencyMs) },
          })} />
        <Slider label="Failure rate" value={settings.api.failureRate} min={0} max={1} step={0.05} format={pct}
          disabled={disabled} onChange={(v) => setApi('failureRate', v)} />
        <Slider label="Hang rate" value={settings.api.hangRate} min={0} max={1} step={0.05} format={pct}
          disabled={disabled} hint="Requests that never answer, so only a timeout can stop them."
          onChange={(v) => setApi('hangRate', v)} />
      </fieldset>
    </form>
  )
}
