import { useEffect, useState } from 'react'

/**
 * While `active` is true, returns Date.now() and updates it on every animation
 * frame (about 60 times a second), so the timeline's "now" line moves smoothly.
 * When inactive, it stops the loop and returns undefined.
 */
export function useNow(active: boolean): number | undefined {
  const [now, setNow] = useState<number>()

  useEffect(() => {
    if (!active) return
    let frame = 0
    const tick = () => {
      setNow(Date.now())
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [active])

  return active ? now : undefined
}
