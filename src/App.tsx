import { useState } from 'react'
import { Controls } from './components/Controls'
import { Legend, Stats } from './components/Stats'
import { Timeline } from './components/Timeline'
import { useNow } from './hooks/useNow'
import { useScenario } from './hooks/useScenario'
import { defaultSettings } from './sim/settings'

export default function App() {
  const [settings, setSettings] = useState(defaultSettings)
  const { snapshot, run, cancel, reset } = useScenario()
  const now = useNow(snapshot.running)
  const nowMs = now !== undefined && snapshot.startedAt !== undefined ? now - snapshot.startedAt : 0

  return (
    <div className="app">
      <header>
        <h1>AsyncLab</h1>
        <p>
          Watch concurrent requests, retries with exponential backoff, timeouts and cancellation happen in real time.
          Change the settings, press Run, and compare.
        </p>
      </header>

      <div className="layout">
        <aside>
          <Controls settings={settings} onChange={setSettings} disabled={snapshot.running} />
        </aside>

        <main>
          <div className="toolbar">
            <button type="button" className="primary" onClick={() => run(settings)} disabled={snapshot.running}>
              Run
            </button>
            <button type="button" onClick={cancel} disabled={!snapshot.running}>Cancel all</button>
            <button type="button" onClick={reset} disabled={snapshot.running || snapshot.rows.length === 0}>
              Clear
            </button>
            <button type="button" className="link" onClick={() => setSettings(defaultSettings)}
              disabled={snapshot.running}>
              Reset settings
            </button>
          </div>

          <Stats snapshot={snapshot} />
          <section className="timeline-card" aria-label="Request timeline">
            <Timeline rows={snapshot.rows} nowMs={nowMs} running={snapshot.running} />
            <Legend />
          </section>
        </main>
      </div>

      <footer>
        Built by Sourabh Mahajan ·{' '}
        <a href="https://github.com/sourabh0110/asynclab" target="_blank" rel="noreferrer">Source on GitHub</a>
      </footer>
    </div>
  )
}
