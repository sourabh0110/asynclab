import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { runScenario } from '../sim/runScenario'
import type { ScenarioSettings } from '../sim/settings'
import { createTimelineStore } from '../sim/timelineStore'

/**
 * Connects the simulation to React.
 *
 * - The store lives in a ref, so it is created once and survives re-renders.
 * - useSyncExternalStore subscribes to it and re-renders when it changes.
 * - Each run gets its own AbortController, so "Cancel" stops everything.
 */
export function useScenario() {
  const [store] = useState(createTimelineStore)
  const controllerRef = useRef<AbortController | null>(null)
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot)

  const run = useCallback(
    (settings: ScenarioSettings) => {
      controllerRef.current?.abort() // stop a previous run, if any
      const controller = new AbortController()
      controllerRef.current = controller
      void runScenario(settings, store, { signal: controller.signal })
    },
    [store],
  )

  const cancel = useCallback(() => controllerRef.current?.abort(), [])
  const reset = useCallback(() => {
    controllerRef.current?.abort()
    store.reset()
  }, [store])

  // Cancel any running scenario when the component unmounts.
  useEffect(() => () => controllerRef.current?.abort(), [])

  return { snapshot, run, cancel, reset }
}
